package za.co.invoicezen.auth;

import java.time.Instant;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import za.co.invoicezen.common.ResourceNotFoundException;

@Service
public class TeamService {
  private final CompanyUserRepository members; private final CurrentUser current; private final UserHubClient hub;
  public TeamService(CompanyUserRepository members, CurrentUser current, UserHubClient hub) { this.members=members; this.current=current; this.hub=hub; }
  public List<TeamController.UserView> all() { return members.findAllByCompanyOrderByCreatedAtAsc(current.company()).stream().map(this::view).toList(); }
  @Transactional public TeamController.UserView create(TeamController.CreateRequest r) { requireAdmin(); var p=hub.register(r.fullName(),r.email(),r.phone(),r.password()); var m=new CompanyUser();m.userId=p.id();m.company=current.company();m.role=validRole(r.role());members.save(m);return view(m,p); }
  @Transactional public TeamController.UserView update(UUID id, TeamController.UpdateRequest r) { requireAdmin();var m=find(id);var p=hub.updateProfile(id,r.fullName(),r.email(),r.phone());m.updatedAt=Instant.now();return view(m,p); }
  @Transactional public TeamController.UserView role(UUID id,String value) { var actor=requireAdmin();var m=find(id);var role=validRole(value);if(m.userId.equals(actor.userId)&&!role.equals("ADMIN"))throw new IllegalArgumentException("You cannot remove your own admin access");lastAdmin(m,!role.equals("ADMIN"));m.role=role;m.updatedAt=Instant.now();return view(m); }
  @Transactional public TeamController.UserView status(UUID id,boolean active) { var actor=requireAdmin();var m=find(id);if(m.userId.equals(actor.userId)&&!active)throw new IllegalArgumentException("You cannot deactivate your own account");lastAdmin(m,!active);m.active=active;m.updatedAt=Instant.now();return view(m); }
  @Transactional public void delete(UUID id) { var actor=requireAdmin();var m=find(id);if(m.userId.equals(actor.userId))throw new IllegalArgumentException("You cannot delete your own account");lastAdmin(m,true);members.delete(m); }
  private void lastAdmin(CompanyUser m,boolean losing) { if(losing&&m.active&&m.role.equals("ADMIN")&&members.countByCompanyAndRoleAndActiveTrue(current.company(),"ADMIN")<=1)throw new IllegalArgumentException("Every company must have at least one active admin"); }
  private CompanyUser requireAdmin() { var m=current.get();if(!m.role.equals("ADMIN"))throw new IllegalArgumentException("Admin access is required");return m; }
  private CompanyUser find(UUID id) { return members.findByUserIdAndCompany(id,current.company()).orElseThrow(()->new ResourceNotFoundException("Team member not found")); }
  private String validRole(String value) { var role=value.toUpperCase();if(!Set.of("ADMIN","USER").contains(role))throw new IllegalArgumentException("Role must be ADMIN or USER");return role; }
  private TeamController.UserView view(CompanyUser m) { return view(m,hub.profile(m.userId)); }
  private TeamController.UserView view(CompanyUser m,UserHubClient.Profile p) { return new TeamController.UserView(m.userId,p.fullName(),p.email(),p.mobileNumber(),m.role,m.active,m.createdAt); }
}
