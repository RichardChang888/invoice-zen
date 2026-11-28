package za.co.invoicezen.audit;

import java.util.List;
import org.springframework.stereotype.Service;
import za.co.invoicezen.auth.*;

@Service
public class AuditService {
  private final AuditEventRepository events;private final CurrentUser current;private final UserHubClient hub;
  public AuditService(AuditEventRepository events,CurrentUser current,UserHubClient hub){this.events=events;this.current=current;this.hub=hub;}
  public void record(String type,Object id,String action,String details){var member=current.get();var event=new AuditEvent();event.company=member.company;event.entityType=type;event.entityId=String.valueOf(id);event.action=action;event.actorUserId=member.userId;event.details=details;events.save(event);}
  public List<View> invoice(Long id){return events.findAllByCompanyAndEntityTypeAndEntityIdOrderByCreatedAtDesc(current.company(),"INVOICE",String.valueOf(id)).stream().map(this::view).toList();}
  private View view(AuditEvent event){String actor="Unknown user";try{var profile=hub.profile(event.actorUserId);actor=profile.fullName().isBlank()?profile.email():profile.fullName();}catch(RuntimeException ignored){}return new View(event.id,event.action,event.details,event.actorUserId,actor,event.createdAt);}
  public record View(Long id,String action,String details,java.util.UUID actorUserId,String actorName,java.time.Instant createdAt){}
}
