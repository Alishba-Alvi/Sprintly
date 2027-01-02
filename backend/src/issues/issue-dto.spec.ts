import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateIssueDto } from './dto/create-issue.dto';
import { UpdateIssueDto } from './dto/update-issue.dto';

const invalid = async <T extends object>(dto: new () => T, body: object) =>
  (await validate(plainToInstance(dto, body))).map((e) => e.property);

describe('issue input validation', () => {
  it('rejects a title made only of spaces', async () => {
    expect(await invalid(CreateIssueDto, { title: '   ', type: 'task', priority: 'low' })).toEqual(['title']);
    expect(await invalid(UpdateIssueDto, { title: '   ' })).toEqual(['title']);
  });

  it('rejects null for fields that cannot be cleared', async () => {
    expect(await invalid(UpdateIssueDto, { title: null, type: null, priority: null })).toEqual(['title', 'type', 'priority']);
  });

  it('trims titles and still allows partial updates and unassigning', async () => {
    expect(plainToInstance(UpdateIssueDto, { title: '  Fix login  ' }).title).toBe('Fix login');
    expect(await invalid(UpdateIssueDto, { assigneeId: null, epicId: null })).toEqual([]);
  });
});
