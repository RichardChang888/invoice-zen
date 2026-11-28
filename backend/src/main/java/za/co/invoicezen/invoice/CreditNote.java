package za.co.invoicezen.invoice;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.*;
import za.co.invoicezen.auth.Company;

@Entity
@Table(name="credit_notes", uniqueConstraints=@UniqueConstraint(columnNames={"company_id","credit_note_number"}))
public class CreditNote {
  @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
  @JsonIgnore @ManyToOne(optional=false,fetch=FetchType.LAZY) @JoinColumn(name="company_id") public Company company;
  @JsonIgnore @ManyToOne(optional=false,fetch=FetchType.LAZY) @JoinColumn(name="invoice_id") public Invoice invoice;
  @Column(nullable=false,length=30) public String creditNoteNumber;
  @Column(nullable=false,precision=19,scale=2) public BigDecimal amount;
  @Column(nullable=false,length=500) public String reason;
  @Column(nullable=false) public LocalDate issueDate;
  @Column(nullable=false) public Instant createdAt=Instant.now();
}
