package pe.fincore.infrastructure;

import java.util.*;
import org.springframework.data.jpa.repository.JpaRepository;
import pe.fincore.domain.BankUser;

public interface UserRepository extends JpaRepository<BankUser,UUID> {
    Optional<BankUser> findByEmail(String email);
}
