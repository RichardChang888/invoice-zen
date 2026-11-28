package za.co.invoicezen.auth;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "company_users")
public class CompanyUser {
  @Id
  @Column(name = "userhub_user_id", nullable = false)
  public UUID userId;

  @ManyToOne(optional = false, fetch = FetchType.EAGER)
  @JoinColumn(name = "company_id")
  public Company company;

  @Column(nullable = false, length = 20)
  public String role = "USER";

  @Column(nullable = false)
  public boolean active = true;

  @Column(name = "lock_password_hash", length = 100)
  public String lockPasswordHash;

  @Column(name = "workspace_locked", nullable = false)
  public boolean workspaceLocked = false;

  @Column(nullable = false)
  public int lockFailedAttempts = 0;

  public Instant lockBlockedUntil;

  @Column(nullable = false)
  public int lockoutLevel = 0;

  @Column(nullable = false)
  public Instant createdAt = Instant.now();

  @Column(nullable = false)
  public Instant updatedAt = Instant.now();
}
