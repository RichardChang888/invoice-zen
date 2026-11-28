package za.co.invoicezen.client;
import jakarta.persistence.*;
import java.time.Instant;
import za.co.invoicezen.auth.Company;
@Entity @Table(name="clients") public class Client {
  @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
  @ManyToOne(optional=false,fetch=FetchType.LAZY) @JoinColumn(name="company_id") @com.fasterxml.jackson.annotation.JsonIgnore public Company company;
  @Column(nullable=false,length=140) public String name;
  @Column(length=160) public String companyName;
  @Column(length=180) public String email;
  @Column(length=40) public String phone;
  @Column(length=500) public String address;
  @Column(length=80) public String taxNumber;
  @Column(nullable=false) public Instant createdAt=Instant.now();
  @Column(nullable=false) public Instant updatedAt=Instant.now();
  public Instant archivedAt;
  @PrePersist void created(){var now=Instant.now();if(createdAt==null)createdAt=now;if(updatedAt==null)updatedAt=createdAt;}
  @PreUpdate void updated(){updatedAt=Instant.now();}
}
