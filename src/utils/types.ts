export const Status = {
  OK: 200,
  UN_AUTHORIZED: 401,
  FORBIDDEN: 403,
  BAD_REQUEST: 400,
  INTERNAL_SERVER_ERROR: 500,
  NOT_FOUND: 404,
} as const;

interface Department {
  id: string;
  name: string;
  parentId: string;
  level: number;
  explain: string;
  managerId: string;
  managerName?: string;
  workspace: string;
  addition?: string;
  createdAt: string;
  children?: Department[];
  depth?: number;
}

interface DepartmentTree extends Department {
  children: DepartmentTree[];
}

interface Position {
  id: number;
  name: string;
  duty: string;
  workspace: string;
  addition?: string;
  createdAt: string;
}

interface UserPositionView {
  positionId: number;
  positionName: string;
  positionDuty?: string;
  departmentId?: string;
  departmentName?: string;
}

interface User {
  id: string;
  userName: string;
  email: string;
  nickName: string;
  phone?: string;
  city?: string;
  createdAt: string;
  avatar: string;
}

interface Task {
  id: number;
  title: string;
  description: string;
  projectId: number;
  projectName: string;
  assigneeId: string;
  assigneeName?: string;
  creatorId: string;
  creatorName?: string;
  status: 'Todo' | 'InProgress' | 'Review' | 'Completed';
  priority: 'Low' | 'Medium' | 'High' | 'Urgent';
  deadline?: string;
  createdAt: string;
  updatedAt: string;
  tags?: Tag[];
  dependencies?: TaskDependency[];
  dependents?: TaskDependency[];
}

interface Tag {
  id: number;
  name: string;
  color?: string;
  createdAt: string;
}

export type DependencyType = 'FinishToStart' | 'StartToStart' | 'FinishToFinish' | 'StartToFinish';

interface TaskDependency {
  taskId: number;
  title: string;
  dependencyType: DependencyType;
}

interface TokenClaim {
  id: string;
  email: string;
  userName: string;
  role: string;
  roles: string[];
  permissions: string[];
}

interface Permission {
  id: number;
  key: string;
  name: string;
  group: string;
  description?: string;
}

interface Role {
  id: string;
  name: string;
  permissions: Permission[];
}



interface TaskComment {
  id: number;
  taskId: number;
  content: string;
  authorId?: string;
  authorName?: string;
  authorAvatar?: string;
  createdAt: string;
}

interface TaskStats {
  total: number;
  todoCount: number;
  inProgressCount: number;
  reviewCount: number;
  completedCount: number;
  overdueCount: number;
  myTaskCount: number;
}

type NotificationType = 'Mention' | 'TaskAssigned' | 'TaskStatusChanged';

interface Notification {
  id: number;
  type: NotificationType;
  taskId: number;
  taskTitle: string;
  commentId?: number;
  commentExcerpt?: string;
  actorId?: string;
  actorName: string;
  newStatus?: string;
  isRead: boolean;
  createdAt: string;
}

interface UserBrief {
  id: string;
  userName: string;
  email: string;
  nickName: string;
  avatar?: string;
  departmentNames: string[];
  positionNames: string[];
}

interface ProjectMemberBrief {
  id: string;
  userName: string;
  email: string;
  nickName: string;
  avatar: string | null;
}

interface Project {
  id: number;
  name: string;
  description: string | null;
  managerId: string | null;
  managerName: string | null;
  status: 'InProgress' | 'Completed' | 'Archived';
  startDate: string | null;
  endDate: string | null;
  createdAt: string;
  updatedAt: string;
  memberCount: number;
  taskCount: number;
  members: ProjectMemberBrief[];
}

interface CreateProjectPayload {
  name: string;
  description?: string;
  managerId: string;
  status?: string;
  startDate?: string;
  endDate?: string;
  memberIds?: string[];
}

interface UpdateProjectPayload {
  name?: string;
  description?: string;
  managerId?: string;
  status?: string;
  startDate?: string;
  endDate?: string;
  memberIds?: string[];
}
export type { UserBrief, User, Department, DepartmentTree, Position, UserPositionView, Task, TaskComment, TokenClaim, Permission, Role, Tag, Project, ProjectMemberBrief, CreateProjectPayload, UpdateProjectPayload };

export type { TaskStats, TaskDependency };

export type { Notification, NotificationType };

