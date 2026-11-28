package za.co.invoicezen.audit;
import java.util.List;import org.springframework.data.jpa.repository.JpaRepository;import za.co.invoicezen.auth.Company;
public interface AuditEventRepository extends JpaRepository<AuditEvent,Long>{List<AuditEvent>findAllByCompanyAndEntityTypeAndEntityIdOrderByCreatedAtDesc(Company company,String entityType,String entityId);}
