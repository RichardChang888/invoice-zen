package za.co.invoicezen.invoice;
import java.util.Optional;import org.springframework.data.jpa.repository.JpaRepository;
public interface InvoiceDocumentRepository extends JpaRepository<InvoiceDocument,Long>{Optional<InvoiceDocument>findTopByInvoiceAndDocumentTypeOrderByVersionDesc(Invoice invoice,String documentType);}
