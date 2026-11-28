package za.co.invoicezen.audit;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;
import za.co.invoicezen.auth.Company;

@Entity
@Table(name="audit_events")
public class AuditEvent {
  @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
  @ManyToOne(optional=false,fetch=FetchType.LAZY) @JoinColumn(name="company_id") public Company company;
  @Column(nullable=false,length=40) public String entityType;
  @Column(nullable=false,length=80) public String entityId;
  @Column(nullable=false,length=60) public String action;
  public UUID actorUserId;
  @Column(columnDefinition="text") public String details;
  @Column(nullable=false) public Instant createdAt=Instant.now();
}
