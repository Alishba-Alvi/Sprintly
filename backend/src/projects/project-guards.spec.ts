import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { ProjectLeadGuard } from './project-lead.guard';
import { ProjectWriteGuard } from './project-write.guard';

const context = (projectRole?: string) =>
  ({
    switchToHttp: () => ({
      getRequest: () => ({ projectMembership: projectRole && { projectRole } }),
    }),
  }) as unknown as ExecutionContext;

describe('project guards', () => {
  const lead = new ProjectLeadGuard();
  const write = new ProjectWriteGuard();

  it('lets only the lead pass the lead guard', () => {
    expect(lead.canActivate(context('lead'))).toBe(true);
    expect(() => lead.canActivate(context('member'))).toThrow(ForbiddenException);
    expect(() => lead.canActivate(context('viewer'))).toThrow(ForbiddenException);
  });

  it('blocks viewers and non-members from writing', () => {
    expect(write.canActivate(context('member'))).toBe(true);
    expect(() => write.canActivate(context('viewer'))).toThrow(ForbiddenException);
    expect(() => write.canActivate(context())).toThrow(ForbiddenException);
  });
});
