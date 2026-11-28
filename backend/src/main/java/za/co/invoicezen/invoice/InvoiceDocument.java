package za.co.invoicezen.invoice;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name="invoice_documents",uniqueConstraints=@UniqueConstraint(columnNames={"invoice_id","document_type","version"}))
public class InvoiceDocument {
  @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
  @ManyToOne(optional=false,fetch=FetchType.LAZY) @JoinColumn(name="invoice_id") public Invoice invoice;
  @Column(nullable=false,length=30) public String documentType="INVOICE";
  @Column(nullable=false) public int version=1;
  @Column(nullable=false,length=80) public String contentType="application/pdf";
  @JdbcTypeCode(SqlTypes.VARBINARY) @Column(nullable=false,columnDefinition="bytea") public byte[] content;
  @Column(nullable=false,length=64) public String sha256;
  public UUID createdByUserId;
  @Column(nullable=false) public Instant createdAt=Instant.now();
}
