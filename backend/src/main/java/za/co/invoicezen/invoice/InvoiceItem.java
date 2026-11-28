package za.co.invoicezen.invoice;
import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import java.math.BigDecimal;
@Entity @Table(name="invoice_items") public class InvoiceItem {
  @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
  @JsonIgnore @ManyToOne(optional=false,fetch=FetchType.LAZY) @JoinColumn(name="invoice_id") public Invoice invoice;
  @Column(nullable=false,length=500) public String description;
  @Column(nullable=false,precision=12,scale=3) public BigDecimal quantity;
  @Column(nullable=false,precision=19,scale=2) public BigDecimal unitPrice;
  @Column(nullable=false,precision=19,scale=2) public BigDecimal lineTotal;
  @Column(nullable=false) public int position;
}
