package pe.fincore;

import java.math.BigDecimal;
import java.util.*;
import java.util.concurrent.*;
import tools.jackson.databind.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.*;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import pe.fincore.application.BankingService;
import static org.assertj.core.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties="springdoc.api-docs.enabled=true")
@AutoConfigureMockMvc
class BankingIntegrationTest {
    @DynamicPropertySource static void requireIsolatedPostgres(DynamicPropertyRegistry props) {
        props.add("FINCORE_DEMO_PASSWORD",()->"");
        props.add("FINCORE_ADMIN_PASSWORD",()->"");
        String url=System.getenv("SPRING_DATASOURCE_URL");
        if(!"true".equals(System.getenv("FINCORE_TEST_DB")) || url==null ||
                !url.matches("jdbc:postgresql://[^/?]+/fincore_test")) {
            throw new IllegalStateException("Las pruebas requieren FINCORE_TEST_DB=true y una URL PostgreSQL que termine en /fincore_test.");
        }
    }
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate db;
    @Autowired BankingService bank;
    private final String password="Test-"+UUID.randomUUID();
    private record Client(String email,MockHttpSession session) {}
    private String email() {return UUID.randomUUID()+"@example.test";}
    private String encode(Object obj) throws Exception {return json.writeValueAsString(obj);}
    private JsonNode result(ResultActions action) throws Exception {
        return json.readTree(action.andReturn().getResponse().getContentAsByteArray());
    }
    private ResultActions write(MockHttpSession session,MockHttpServletRequestBuilder req,Object body) throws Exception {
        JsonNode csrf=result(mvc.perform(get("/api/auth/csrf").session(session)).andExpect(status().isOk()));
        return mvc.perform(req.session(session).header(csrf.get("headerName").asString(),csrf.get("token").asString())
                .contentType("application/json").content(encode(body)));
    }
    private Client register() throws Exception {
        String email=email();
        var session=new MockHttpSession();
        write(session,post("/api/auth/register"),Map.of("email",email,"password",password,"displayName","Persona de prueba")).andExpect(status().isCreated());
        return new Client(email,session);
    }
    private UUID account(Client client) throws Exception {
        return UUID.fromString(result(write(client.session,post("/api/accounts"),Map.of("currency","PEN","name","Cuenta de prueba"))
            .andExpect(status().isCreated()).andExpect(jsonPath("$.balance").value("1000.00"))).get("id").asString());
    }
    private ResultActions send(Client client,UUID src,UUID dst,String amount,UUID key) throws Exception {
        return write(client.session,post("/api/transfers").header("Idempotency-Key",key),Map.of("sourceId",src,"destinationId",dst,"amount",amount));
    }
    @Test void registrationLoginLogoutAndCsrf() throws Exception {
        Client c=register();
        mvc.perform(get("/api/me").session(c.session)).andExpect(status().isOk()).andExpect(jsonPath("$.email").value(c.email));
        mvc.perform(post("/api/auth/logout").session(c.session)).andExpect(status().isForbidden());
        write(c.session,post("/api/auth/logout"),Map.of()).andExpect(status().isNoContent());
        mvc.perform(get("/api/me")).andExpect(status().isUnauthorized());
        MockHttpSession fresh=new MockHttpSession();
        write(fresh,post("/api/auth/login"),Map.of("email",c.email,"password","wrong-password")).andExpect(status().isUnauthorized());
        write(fresh,post("/api/auth/login"),Map.of("email",c.email,"password",password)).andExpect(status().isOk());
        mvc.perform(get("/api/openapi").session(fresh)).andExpect(status().isOk()).andExpect(jsonPath("$.paths['/api/transfers']").exists());
        write(fresh,patch("/api/me"),Map.of("displayName","Nombre actualizado")).andExpect(status().isOk()).andExpect(jsonPath("$.displayName").value("Nombre actualizado"));
        mvc.perform(get("/api/admin/audit").session(fresh)).andExpect(status().isForbidden());
        assertThat(db.queryForObject("select password_hash from users where email=?",String.class,c.email)).isNotEqualTo(password).startsWith("$2");
    }
    @Test void doubleEntryReplayBalancesAndAudit() throws Exception {
        Client client=register(), outsider=register();
        UUID src=account(client),dst=account(client), key=UUID.randomUUID();
        JsonNode posted=result(send(client,src,dst,"25.70",key).andExpect(status().isOk()));
        send(client,src,dst,"25.70",key).andExpect(status().isOk()).andExpect(jsonPath("$.id").value(posted.get("id").asString()));
        send(client,src,dst,"26",key).andExpect(status().isConflict());
        UUID id=UUID.fromString(posted.get("id").asString());
        assertThat(bank.account(client.email,src).balance()).isEqualTo("974.30");
        assertThat(bank.account(client.email,dst).balance()).isEqualTo("1025.70");
        assertThat(db.queryForObject("select sum(e.delta) from ledger_entries e join ledger_transactions l on l.id=e.transaction_id where l.transfer_id=?",BigDecimal.class,id)).isEqualByComparingTo("0");
        assertThat(db.queryForObject("select count(*) from audit_logs where resource_id=? and action='TRANSFER_POSTED'",Integer.class,id)).isEqualTo(1);
        String csv=mvc.perform(get("/api/accounts/"+src+"/statement").session(client.session)).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        assertThat(csv).contains("Apertura,1000.00,1000.00,PEN","Transferencia,-25.70,974.30,PEN");
        String today=java.time.LocalDate.now(java.time.ZoneOffset.UTC).toString();
        mvc.perform(get("/api/accounts/"+src+"/report").param("from",today).param("to",today).session(client.session))
            .andExpect(status().isOk()).andExpect(jsonPath("$.outgoing").value("25.70")).andExpect(jsonPath("$.incomingCount").value(0));
        mvc.perform(get("/api/accounts/"+src+"/statement").session(outsider.session)).andExpect(status().isNotFound());
        mvc.perform(get("/api/accounts/"+src+"/report").param("from",today).param("to",today).session(outsider.session)).andExpect(status().isNotFound());
        mvc.perform(get("/api/accounts/"+src).session(outsider.session)).andExpect(status().isNotFound());
        mvc.perform(get("/api/accounts/"+src+"/movements").session(outsider.session)).andExpect(status().isNotFound());
        mvc.perform(get("/api/transfers/"+id).session(outsider.session)).andExpect(status().isNotFound());
        send(outsider,src,dst,"1",UUID.randomUUID()).andExpect(status().isNotFound());
        send(client,src,dst,"990",UUID.randomUUID()).andExpect(status().isUnprocessableEntity());
        assertThat(db.queryForObject("select count(*) from transfers where source_id=?",Integer.class,src)).isOne();
    }
    @Test void concurrentPaymentsCannotOverdraw() throws Exception {
        Client client=register();
        UUID src=account(client),dst=account(client);
        var pool=Executors.newFixedThreadPool(2);
        var start=new CountDownLatch(1);
        Callable<Boolean> attempt=()->{
            start.await(10,TimeUnit.SECONDS);
            try {bank.send(client.email,src,dst,new BigDecimal("800.00"),UUID.randomUUID());return true;}
            catch(org.springframework.dao.DataAccessException e) {
                assertThat(e.getMostSpecificCause().getMessage()).contains("insufficient_funds");
                return false;
            }
        };
        try {
            var a=pool.submit(attempt); var b=pool.submit(attempt); start.countDown();
            assertThat(List.of(a.get(10,TimeUnit.SECONDS),b.get(10,TimeUnit.SECONDS))).containsExactlyInAnyOrder(true,false);
        } finally {pool.shutdownNow();}
        assertThat(bank.account(client.email,src).balance()).isEqualTo("200.00");
        assertThat(bank.account(client.email,dst).balance()).isEqualTo("1800.00");
    }
    @Test void concurrentRetriesShareReceipt() throws Exception {
        Client c=register(); UUID src=account(c),dst=account(c),key=UUID.randomUUID();
        var start=new CountDownLatch(1);
        var pool=Executors.newFixedThreadPool(2);
        Callable<UUID> retry=()->{
            assertThat(start.await(10,TimeUnit.SECONDS)).isTrue();
            return bank.send(c.email,src,dst,new BigDecimal("55"),key).id();
        };
        try {
            var first=pool.submit(retry); var second=pool.submit(retry); start.countDown();
            assertThat(first.get(10,TimeUnit.SECONDS)).isEqualTo(second.get(10,TimeUnit.SECONDS));
        } finally {pool.shutdownNow();}
        assertThat(bank.account(c.email,src).balance()).isEqualTo("945.00");
        assertThat(bank.account(c.email,dst).balance()).isEqualTo("1055.00");
        assertThat(db.queryForObject("select count(*) from transfers where source_id=?",Integer.class,src)).isOne();
    }
    @Autowired org.springframework.transaction.support.TransactionTemplate tx;
    @Autowired pe.fincore.infrastructure.DemoSeeder seeder;
    @Autowired org.springframework.core.env.ConfigurableEnvironment environment;
    @Test @org.springframework.transaction.annotation.Transactional
    void optionalSeederIsIdempotentAndAdminCanReadAudit() throws Exception {
        String propertySourceName="fincore-test-seed";
        var props=environment.getPropertySources();
        props.addFirst(new org.springframework.core.env.MapPropertySource(propertySourceName,Map.of(
            "FINCORE_DEMO_PASSWORD",password,"FINCORE_ADMIN_PASSWORD",password)));
        try {
            seeder.run(null);
            seeder.run(null);
            String demo=pe.fincore.infrastructure.DemoSeeder.DEMO;
            assertThat(bank.accounts(demo)).hasSize(2);
            assertThat(db.queryForObject("select count(*) from transfers t join users u on u.id=t.actor_id where email=?",Integer.class,demo)).isEqualTo(3);
            var session=new MockHttpSession();
            write(session,post("/api/auth/login"),Map.of("email",pe.fincore.infrastructure.DemoSeeder.ADMIN,"password",password))
                .andExpect(status().isOk()).andExpect(jsonPath("$.role").value("ADMIN"));
            mvc.perform(get("/api/admin/audit").session(session)).andExpect(status().isOk()).andExpect(jsonPath("$[0].action").isString());
            mvc.perform(get("/api/admin/security").session(session)).andExpect(status().isOk()).andExpect(jsonPath("$[0].action").isString());
        } finally { props.remove(propertySourceName); }
    }
    @Test void rollbackCancelsAllTransferWrites() throws Exception {
        Client c=register(); UUID src=account(c),dst=account(c),key=UUID.randomUUID();
        tx.executeWithoutResult(status->{
            bank.send(c.email,src,dst,new BigDecimal("10"),key);
            status.setRollbackOnly();
        });
        assertThat(bank.account(c.email,src).balance()).isEqualTo("1000.00");
        assertThat(bank.account(c.email,dst).balance()).isEqualTo("1000.00");
        assertThat(db.queryForObject("select count(*) from transfers where source_id=?",Integer.class,src)).isZero();
        assertThat(db.queryForObject("select count(*) from idempotency_keys where request_key=?",Integer.class,key)).isZero();
    }
    @Test void movementsArePagedAndRestrictedToTheOwner() throws Exception {
        Client owner=register(), other=register();
        UUID src=account(owner), dst=account(owner);
        send(owner,src,dst,"12.30",UUID.randomUUID()).andExpect(status().isOk());
        send(owner,src,dst,"7.15",UUID.randomUUID()).andExpect(status().isOk());
        String path="/api/accounts/"+src+"/movements";
        var first=result(mvc.perform(get(path).session(owner.session).param("size","1"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.hasNext").value(true)));
        var second=result(mvc.perform(get(path).session(owner.session).param("page","1").param("size","1"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.hasNext").value(false)));
        assertThat(first.at("/items/0/id").asString()).isNotEmpty().isNotEqualTo(second.at("/items/0/id").asString());
        mvc.perform(get(path).session(other.session)).andExpect(status().isNotFound());
        mvc.perform(get(path).session(owner.session).param("size","101")).andExpect(status().isBadRequest());
        mvc.perform(get("/api/accounts/"+src+"/report").session(owner.session)
            .param("from","2026-03-02").param("to","2026-03-01")).andExpect(status().isBadRequest());
    }
    @Test void receiptMatchesBalancesAndContainerOwner() throws Exception {
        Client client=register(), other=register();
        UUID from=account(client), to=account(client);
        var tx=result(send(client,from,to,"7.35",UUID.randomUUID()).andExpect(status().isOk()));
        String receipt="/api/transfers/"+tx.get("id").asString();
        mvc.perform(get(receipt).session(client.session)).andExpect(status().isOk())
            .andExpect(jsonPath("$.amount").value("7.35"));
        mvc.perform(get(receipt).session(other.session)).andExpect(status().isNotFound());
        mvc.perform(get("/api/accounts").session(client.session)).andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(2));
        mvc.perform(get("/api/accounts/"+from).session(client.session))
            .andExpect(jsonPath("$.balance").value("992.65"));
        mvc.perform(get("/api/accounts/"+to).session(client.session))
            .andExpect(jsonPath("$.balance").value("1007.35"));
    }
}
