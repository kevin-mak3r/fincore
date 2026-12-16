package pe.fincore.application;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.*;
// import java.sql.*;
import java.io.*;
import org.springframework.jdbc.core.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@Transactional(readOnly=true)
public class BankingService {
    public record Account(UUID id,String name,String currency,String balance) {}
    public record Transfer(UUID id,UUID sourceId,UUID destinationId,String amount,Instant createdAt) {}
    public record Page<T>(List<T> items,int page,int size,boolean hasNext) {}
    public record Event(long id,String action,Instant createdAt) {}
    private final JdbcTemplate db;
    public BankingService(JdbcTemplate db) { this.db=db; }
    private static final String ACCOUNTS="""
        select a.id,a.name,a.currency,a.balance from bank_accounts a
        join account_holders h on h.account_id=a.id join users u on u.id=h.user_id where u.email=?
        """;
    private static final String TRANSFERS="select t.id,t.source_id,t.destination_id,t.amount,t.created_at from transfers t ";
    private static final RowMapper<Account> ACCOUNT=(r,i)->new Account(r.getObject(1,UUID.class),r.getString(2),r.getString(3),r.getBigDecimal(4).toPlainString());
    private static final RowMapper<Transfer> TRANSFER=(r,i)->new Transfer(r.getObject(1,UUID.class),r.getObject(2,UUID.class),r.getObject(3,UUID.class),r.getBigDecimal(4).toPlainString(),r.getTimestamp(5).toInstant());
    private static ResponseStatusException missing() {return new ResponseStatusException(HttpStatus.NOT_FOUND,"Recurso no disponible.");}
    public List<Account> accounts(String email) {return db.query(ACCOUNTS+" order by a.created_at,a.id",ACCOUNT,email);}
    public Account account(String email,UUID id) {
        return db.query(ACCOUNTS+" and a.id=?",ACCOUNT,email,id).stream().findFirst().orElseThrow(BankingService::missing);
    }
    @Transactional
    public Account open(String email,String name,String currency) {
        UUID id=db.queryForObject("select open_account(id,?,?) from users where email=?",UUID.class,currency,name.strip(),email);
        return account(email,id);
    }
    @Transactional
    public Transfer send(String email,UUID source,UUID destination,BigDecimal amount,UUID key) {
        UUID id=db.queryForObject("select post_transfer(id,?,?,?,?) from users where email=?",UUID.class,source,destination,amount,key,email);
        return transfer(email,id);
    }
    public Transfer transfer(String email,UUID id) {
        return db.query(TRANSFERS+"""
            where t.id=? and exists(select 1 from account_holders h join users u on u.id=h.user_id
              where h.account_id in(t.source_id,t.destination_id) and u.email=?)
            """,TRANSFER,id,email).stream().findFirst().orElseThrow(BankingService::missing);
    }
    public Page<Transfer> movements(String email,UUID account,String search,int page,int size) {
        account(email,account);
        String needle=search.strip().toLowerCase(Locale.ROOT);
        List<Transfer> result=db.query(TRANSFERS+"""
            where (t.source_id=? or t.destination_id=?) and
              strpos(concat_ws(' ',t.id,t.source_id,t.destination_id,t.amount),?) > 0
            order by t.created_at desc,t.id desc limit ? offset ?
            """,TRANSFER,account,account,needle,size+1,(long)page*size);
        boolean more=result.size()>size;
        return new Page<>(more ? result.subList(0,size) : result,page,size,more);
    }
    public record Report(String incoming,String outgoing,long incomingCount,long outgoingCount) {}
    public Report report(String email,UUID account,java.time.LocalDate from,java.time.LocalDate to) {
        account(email,account);
        if(from.isAfter(to) || to.getYear()>9999 || from.getYear()<1)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Intervalo de fechas inválido.");
        return db.queryForObject("""
            select coalesce(sum(amount) filter(where destination_id=?),0.00),
                   coalesce(sum(amount) filter(where source_id=?),0.00),
                   count(*) filter(where destination_id=?),count(*) filter(where source_id=?)
            from transfers where (source_id=? or destination_id=?) and created_at>=? and created_at<?
            """,(r,i)->new Report(r.getBigDecimal(1).toPlainString(),r.getBigDecimal(2).toPlainString(),r.getLong(3),r.getLong(4)),
            account,account,account,account,account,account,from.atStartOfDay().atOffset(java.time.ZoneOffset.UTC),
            to.plusDays(1).atStartOfDay().atOffset(java.time.ZoneOffset.UTC));
    }
    public void statement(String email,UUID account,PrintWriter out) {
        account(email,account);
        out.println("fecha,asiento,transferencia,concepto,importe_firmado,saldo,moneda");
        db.query("""
            select l.created_at,l.id,l.transfer_id,e.delta,
                   sum(e.delta) over (order by l.posting_order rows unbounded preceding) as saldo,a.currency
            from ledger_entries e join ledger_transactions l on l.id=e.transaction_id
            join bank_accounts a on a.id=e.account_id
            where e.account_id=? order by l.posting_order
            """,(RowCallbackHandler) r->{
            UUID transfer=r.getObject(3,UUID.class);
            out.printf("%s,%s,%s,%s,%s,%s,%s%n",r.getTimestamp(1).toInstant(),r.getObject(2),
                transfer==null?"":transfer,transfer==null?"Apertura":"Transferencia",r.getBigDecimal(4).toPlainString(),
                r.getBigDecimal(5).toPlainString(),r.getString(6));
        },account);
    }
    public List<Event> audit(boolean security,int page,int size) {
        String sql=security?"select id,event,created_at from security_events":"select id,action,created_at from audit_logs";
        return db.query(sql+" order by id desc limit ? offset ?",(r,i)->new Event(r.getLong(1),r.getString(2),r.getTimestamp(3).toInstant()),size,(long)page*size);
    }
}
