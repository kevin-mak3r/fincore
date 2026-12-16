package pe.fincore.domain;

import jakarta.persistence.*;
import java.util.*;

@Entity
@Table(name="users")
public class BankUser {
    @Id @GeneratedValue(strategy=GenerationType.UUID) private UUID id;
    @Column(nullable=false) private String email;
    @Column(name="password_hash", nullable=false) private String passwordHash;
    @Column(nullable=false) private String role;

    protected BankUser() {}
    public BankUser(String email, String passwordHash) {
        this.email = email;
        this.passwordHash = passwordHash;
        this.role = "USER";
    }
    public void grantAdministration() { this.role="ADMIN"; }
    public UUID getId() { return id; }
    public String getEmail() { return email; }
    public String getPasswordHash() { return passwordHash; }
    public String getRole() { return role; }
}
