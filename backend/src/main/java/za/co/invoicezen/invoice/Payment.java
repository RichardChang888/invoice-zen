package za.co.invoicezen.invoice;
import com.fasterxml.jackson.annotation.JsonIgnore;import jakarta.persistence.*;import java.math.BigDecimal;import java.time.*;
@Entity @Table(name="payments") public class Payment {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
 @JsonIgnore @ManyToOne(optional=false,fetch=FetchType.LAZY)@JoinColumn(name="invoice_id") public Invoice invoice;
 @Column(nullable=false,precision=19,scale=2) public BigDecimal amount;
 @Column(nullable=false) public LocalDate paymentDate;
 @Column(nullable=false) public Instant reflectedAt;
 @Column(nullable=false,length=30) public String method;
 @Column(length=120) public String reference;
 @Column(nullable=false) public Instant createdAt=Instant.now();
}
