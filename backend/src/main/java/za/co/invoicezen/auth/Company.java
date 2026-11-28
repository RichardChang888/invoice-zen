package za.co.invoicezen.auth;
import jakarta.persistence.*;
import java.time.Instant;
@Entity
@Table(name = "companies")
public class Company {
  @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
  @Column(nullable=false,length=160) public String name;
  @Column(length=180) public String email;
  @Column(length=80) public String taxNumber;
  @Column(length=500) public String address;
  @Column(length=40) public String phone;
  @Column(length=120) public String website;
  @Column(length=120) public String bankName;
  @Column(length=80) public String bankAccountName;
  @Column(length=80) public String bankAccountNumber;
  @Column(length=30) public String bankBranchCode;
  @Column(nullable=false,length=10) public String invoicePrefix="INV";
  @Column(nullable=false,precision=5,scale=2) public java.math.BigDecimal defaultTaxRate=java.math.BigDecimal.valueOf(15);
  @Column(name="logo") public byte[] logo;
  @Column(length=80) public String logoContentType;
  @Column(nullable=false,length=10) public String logoShape="SQUARE";
  @Column(nullable=false,length=30) public String defaultInvoiceTemplate="CLASSIC";
  @Column(nullable=false) public long invoiceNextNumber=1;
  @Column(nullable=false) public long creditNextNumber=1;
  @Column(nullable=false,length=60) public String timezone="Africa/Johannesburg";
  @Column(nullable=false) public Instant createdAt=Instant.now();
}
