const mockTaskRow = {
  id: 'task-1',
  user_id: 'user-123',
  type: 'brief',
  title: 'Review daily brief',
  description: 'Your agent prepared a brief',
  status: 'pending',
  priority: 5,
  payload: {},
  created_at: '2026-03-03T00:00:00Z',
  updated_at: '2026-03-03T00:00:00Z',
};

jest.mock('../../lib/agent/approval-engine', () => ({
  executeApprovedTask: jest.fn().mockResolvedValue({ success: true, action: 'task_acknowledged' }),
  shouldAutoApprove: jest.fn().mockReturnValue(false),
}));

jest.mock('../../lib/stores/agent-profile', () => ({
  useAgentProfileStore: { getState: jest.fn().mockReturnValue({ profile: null }) },
}));

jest.mock('../../lib/supabase', () => ({
  supabase: {
    from: jest.fn(() => {
      const chain: any = {
        select: jest.fn().mockReturnThis(),
        insert: jest.fn().mockReturnThis(),
        update: jest.fn().mockReturnThis(),
        delete: jest.fn().mockReturnThis(),
        eq: jest.fn().mockReturnThis(),
        order: jest.fn().mockReturnThis(),
        single: jest.fn().mockReturnThis(),
        maybeSingle: jest.fn().mockReturnThis(),
      };
      chain.then = (resolve: any) => resolve({ data: [mockTaskRow], error: null });
      return chain;
    }),
    auth: {
      getUser: jest.fn().mockResolvedValue({ data: { user: { id: 'user-123' } }, error: null }),
    },
  },
}));

import { useAgentTasksStore } from '../../lib/stores/agent-tasks';

beforeEach(() => {
  useAgentTasksStore.setState({ tasks: [], pendingCount: 0, isLoading: false, error: null });
});

describe('agent-tasks store', () => {
  describe('initial state', () => {
    it('starts with empty tasks', () => {
      expect(useAgentTasksStore.getState().tasks).toEqual([]);
    });

    it('starts with pendingCount 0', () => {
      expect(useAgentTasksStore.getState().pendingCount).toBe(0);
    });
  });

  describe('loadTasks', () => {
    it('maps task rows to camelCase AgentTask', async () => {
      await useAgentTasksStore.getState().loadTasks();

      const { tasks } = useAgentTasksStore.getState();
      expect(tasks).toHaveLength(1);
      expect(tasks[0].id).toBe('task-1');
      expect(tasks[0].userId).toBe('user-123');
      expect(tasks[0].type).toBe('brief');
      expect(tasks[0].title).toBe('Review daily brief');
      expect(tasks[0].status).toBe('pending');
      expect(tasks[0].priority).toBe(5);
    });

    it('sets pendingCount correctly', async () => {
      await useAgentTasksStore.getState().loadTasks();
      expect(useAgentTasksStore.getState().pendingCount).toBe(1);
    });

    it('sets isLoading false after load', async () => {
      await useAgentTasksStore.getState().loadTasks();
      expect(useAgentTasksStore.getState().isLoading).toBe(false);
    });
  });

  describe('approveTask', () => {
    it('updates task status to approved in local state', async () => {
      useAgentTasksStore.setState({
        tasks: [
          {
            id: 'task-1',
            userId: 'user-123',
            type: 'brief',
            title: 'Review daily brief',
            description: null,
            status: 'pending',
            priority: 5,
            payload: {},
            createdAt: '2026-03-03T00:00:00Z',
            updatedAt: '2026-03-03T00:00:00Z',
          },
        ],
        pendingCount: 1,
      });

      await useAgentTasksStore.getState().approveTask('task-1');

      const task = useAgentTasksStore.getState().tasks.find((t) => t.id === 'task-1');
      expect(task!.status).toBe('approved');
      expect(useAgentTasksStore.getState().pendingCount).toBe(0);
    });
  });

  describe('rejectTask', () => {
    it('updates task status to rejected in local state', async () => {
      useAgentTasksStore.setState({
        tasks: [
          {
            id: 'task-2',
            userId: 'user-123',
            type: 'recommendation',
            title: 'Try new CTA',
            description: null,
            status: 'pending',
            priority: 3,
            payload: {},
            createdAt: '2026-03-03T00:00:00Z',
            updatedAt: '2026-03-03T00:00:00Z',
          },
        ],
        pendingCount: 1,
      });

      await useAgentTasksStore.getState().rejectTask('task-2');

      const task = useAgentTasksStore.getState().tasks.find((t) => t.id === 'task-2');
      expect(task!.status).toBe('rejected');
      expect(useAgentTasksStore.getState().pendingCount).toBe(0);
    });
  });

  describe('createTask', () => {
    it('calls insert on agent_tasks table', async () => {
      const { supabase } = require('../../lib/supabase');
      await useAgentTasksStore.getState().createTask({
        type: 'brief',
        title: 'New Task',
        description: null,
        priority: 5,
        payload: {},
      });
      expect(supabase.from).toHaveBeenCalledWith('agent_tasks');
    });
  });
});
