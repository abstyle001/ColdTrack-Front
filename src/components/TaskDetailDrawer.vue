<script setup lang="ts">
import { ref, watch, computed, useTemplateRef, nextTick } from 'vue';
import { useI18n } from 'vue-i18n';
import type { Task, TaskComment, ProjectMemberBrief } from '../utils/types';
import {
  fetchTaskCommentsRequest,
  createTaskCommentRequest,
} from '../api/task';
import { fetchProjectDetailRequest } from '../api/project';
import { usePermission } from '../logic/usePermission';
import { useUserStore } from '../store';

const props = defineProps<{ task: Task | null }>();
const open = defineModel<boolean>('open', { default: false });

const { can } = usePermission();
const { t } = useI18n();
const toast = useToast();
const userStore = useUserStore();

const comments = ref<TaskComment[]>([]);
const commentsLoading = ref(false);
const newContent = ref('');
const sending = ref(false);

// ===== @提及 =====
const members = ref<ProjectMemberBrief[]>([]);
const mentionOpen = ref(false);
const mentionQuery = ref('');
const mentionStart = ref(-1);
const mentionActiveIndex = ref(0);
// 已选择的提及：userId → 插入文本中的显示名（提交时按文本中仍存在的 @ 过滤）
const selectedMentions = ref<Map<string, string>>(new Map());
const commentInput = useTemplateRef<{ textareaRef: HTMLTextAreaElement | null }>('commentInput');

function displayName(m: ProjectMemberBrief): string {
  return m.nickName || m.userName;
}

const mentionCandidates = computed(() => {
  const q = mentionQuery.value.toLowerCase();
  return members.value
    .filter((m) =>
      !q
      || displayName(m).toLowerCase().includes(q)
      || (m.userName || '').toLowerCase().includes(q)
      || (m.email || '').toLowerCase().includes(q))
    .slice(0, 8);
});

async function loadMembers() {
  if (!props.task) return;
  const project = await fetchProjectDetailRequest(props.task.projectId);
  members.value = (project?.members ?? []).filter((m) => m.id !== userStore.user.id);
}

function onCommentInput() {
  const el = commentInput.value?.textareaRef;
  if (!el) return;
  const caret = el.selectionStart ?? 0;
  const before = el.value.slice(0, caret);
  const at = before.lastIndexOf('@');
  if (at === -1) {
    mentionOpen.value = false;
    return;
  }
  const prevChar = at > 0 ? before[at - 1] : '';
  const query = before.slice(at + 1);
  // @ 须位于开头或空白之后，且 @ 到光标之间无空白
  if ((prevChar && !/\s/.test(prevChar)) || /\s/.test(query)) {
    mentionOpen.value = false;
    return;
  }
  mentionStart.value = at;
  mentionQuery.value = query;
  mentionActiveIndex.value = 0;
  mentionOpen.value = true;
}

function selectMention(m: ProjectMemberBrief) {
  const el = commentInput.value?.textareaRef;
  if (!el || mentionStart.value < 0) return;
  const caret = el.selectionStart ?? el.value.length;
  const label = displayName(m);
  const insert = `@${label} `;
  newContent.value = el.value.slice(0, mentionStart.value) + insert + el.value.slice(caret);
  selectedMentions.value.set(m.id, label);
  mentionOpen.value = false;
  nextTick(() => {
    el.focus();
    const pos = mentionStart.value + insert.length;
    el.setSelectionRange(pos, pos);
  });
}

function onCommentKeydown(e: KeyboardEvent) {
  if (!mentionOpen.value) return;
  const count = mentionCandidates.value.length;
  if (e.key === 'Escape') {
    mentionOpen.value = false;
    return;
  }
  if (count === 0) return;
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    mentionActiveIndex.value = (mentionActiveIndex.value + 1) % count;
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    mentionActiveIndex.value = (mentionActiveIndex.value - 1 + count) % count;
  } else if (e.key === 'Enter' || e.key === 'Tab') {
    e.preventDefault();
    selectMention(mentionCandidates.value[mentionActiveIndex.value]);
  }
}

const statusLabel = computed<Record<string, string>>(() => ({
  Todo: t('task.status.todo'),
  InProgress: t('task.status.inProgress'),
  Review: t('task.status.review'),
  Completed: t('task.status.completed'),
}));
const statusColor: Record<string, string> = {
  Todo: 'neutral',
  InProgress: 'info',
  Review: 'warning',
  Completed: 'success',
};

const priorityLabel = computed<Record<string, string>>(() => ({
  Low: t('task.priority.low'),
  Medium: t('task.priority.medium'),
  High: t('task.priority.high'),
  Urgent: t('task.priority.urgent'),
}));
const priorityColor: Record<string, string> = {
  Low: 'neutral',
  Medium: 'info',
  High: 'warning',
  Urgent: 'error',
};

function isOverdue(deadline?: string): boolean {
  if (!deadline) return false;
  return new Date(deadline) < new Date();
}

const dependencyTypeLabel = computed<Record<string, string>>(() => ({
  FinishToStart: t('task.dependency.fs'),
  StartToStart: t('task.dependency.ss'),
  FinishToFinish: t('task.dependency.ff'),
  StartToFinish: t('task.dependency.sf'),
}));

function avatarText(c: TaskComment): string {
  return (c.authorName || '?').charAt(0);
}

async function loadComments() {
  if (!props.task) return;
  commentsLoading.value = true;
  const data = await fetchTaskCommentsRequest(props.task.id);
  comments.value = data ?? [];
  commentsLoading.value = false;
}

// 抽屉打开（或任务切换）时重新加载评论与项目成员
watch([open, () => props.task?.id], ([isOpen]) => {
  if (isOpen) {
    newContent.value = '';
    selectedMentions.value.clear();
    mentionOpen.value = false;
    loadComments();
    loadMembers();
  }
});

async function submitComment() {
  const content = newContent.value.trim();
  if (!content || sending.value || !props.task) return;
  const mentionedUserIds = [...selectedMentions.value.entries()]
    .filter(([, label]) => content.includes(`@${label}`))
    .map(([id]) => id);
  sending.value = true;
  const r = await createTaskCommentRequest(props.task.id, content, mentionedUserIds);
  sending.value = false;
  if (r.err) {
    toast.add({
      title: t('task.toast.commentFailed'),
      description: r.err,
      icon: 'i-material-symbols:error-circle-rounded-outline-sharp',
      color: 'error',
    });
    return;
  }
  newContent.value = '';
  selectedMentions.value.clear();
  if (r.data) comments.value.push(r.data);
  toast.add({
    title: t('task.toast.commentSuccess'),
    description: t('task.toast.commentPublished'),
    icon: 'i-material-symbols:check-circle-outline',
    color: 'success',
  });
}
</script>

<template>
  <USlideover
    v-model:open="open"
    :title="task ? task.title : t('task.drawer.detailTitle')"
    :description="task ? t('task.drawer.createdBy', { name: task.creatorName || '—' }) : undefined"
  >
    <template #body>
      <div v-if="task" class="flex flex-col gap-4">
        <!-- 状态 / 优先级标签 -->
        <div class="flex flex-wrap items-center gap-1.5">
          <UBadge
            :label="statusLabel[task.status] || task.status"
            :color="statusColor[task.status] || 'neutral'"
            variant="solid"
            size="sm"
          />
          <UBadge
            :label="priorityLabel[task.priority] || task.priority"
            :color="priorityColor[task.priority] || 'neutral'"
            variant="soft"
            size="sm"
          />
        </div>

        <!-- 标签 -->
        <div v-if="task.tags && task.tags.length" class="flex flex-wrap items-center gap-1.5">
          <UBadge
            v-for="tag in task.tags"
            :key="tag.id"
            :label="tag.name"
            :color="tag.color || 'neutral'"
            variant="soft"
            size="sm"
          />
        </div>

        <!-- 任务描述 -->
        <div v-if="task.description">
          <p class="text-xs text-muted mb-1.5">{{ t('task.drawer.description') }}</p>
          <p class="text-sm whitespace-pre-wrap">{{ task.description }}</p>
        </div>

        <!-- 前置 / 后置任务 -->
        <div v-if="(task.dependencies && task.dependencies.length) || (task.dependents && task.dependents.length)" class="flex flex-col gap-3">
          <div v-if="task.dependencies && task.dependencies.length">
            <p class="text-xs text-muted mb-1.5">{{ t('task.drawer.predecessors') }}</p>
            <div class="flex flex-col gap-1.5">
              <div v-for="dep in task.dependencies" :key="dep.taskId" class="flex items-center gap-2">
                <UBadge :label="dependencyTypeLabel[dep.dependencyType] || dep.dependencyType" color="info" variant="soft" size="xs" />
                <span class="text-sm">{{ dep.title }}</span>
              </div>
            </div>
          </div>
          <div v-if="task.dependents && task.dependents.length">
            <p class="text-xs text-muted mb-1.5">{{ t('task.drawer.successors') }}</p>
            <div class="flex flex-col gap-1.5">
              <div v-for="dep in task.dependents" :key="dep.taskId" class="flex items-center gap-2">
                <UBadge :label="dependencyTypeLabel[dep.dependencyType] || dep.dependencyType" color="neutral" variant="soft" size="xs" />
                <span class="text-sm">{{ dep.title }}</span>
              </div>
            </div>
          </div>
        </div>

        <!-- 元信息 -->
        <div class="grid grid-cols-2 gap-x-4 gap-y-2.5 rounded-md border border-default bg-elevated/40 p-3">
          <div class="flex flex-col gap-0.5">
            <span class="text-xs text-muted">{{ t('task.drawer.assignee') }}</span>
            <span class="text-sm">{{ task.assigneeName || t('task.drawer.unassigned') }}</span>
          </div>
          <div class="flex flex-col gap-0.5">
            <span class="text-xs text-muted">{{ t('task.drawer.creator') }}</span>
            <span class="text-sm">{{ task.creatorName || '—' }}</span>
          </div>
          <div class="flex flex-col gap-0.5">
            <span class="text-xs text-muted">{{ t('task.drawer.deadline') }}</span>
            <span class="text-sm" :class="isOverdue(task.deadline) ? 'text-error' : ''">
              {{ task.deadline || '—' }}
            </span>
          </div>
          <div class="flex flex-col gap-0.5">
            <span class="text-xs text-muted">{{ t('task.drawer.createdAt') }}</span>
            <span class="text-sm">{{ task.createdAt }}</span>
          </div>
        </div>

        <USeparator />

        <!-- 评论区 -->
        <div>
          <div class="flex items-center justify-between mb-3">
            <span class="text-sm font-medium">{{ t('task.drawer.comments') }}</span>
            <UBadge :label="String(comments.length)" color="neutral" variant="soft" size="xs" />
          </div>

          <div v-if="commentsLoading" class="flex items-center justify-center py-8 text-muted text-sm">
            {{ t('task.drawer.loading') }}
          </div>
          <div
            v-else-if="comments.length === 0"
            class="flex flex-col items-center justify-center py-8 text-muted/60 text-sm"
          >
            <UIcon name="i-lucide-message-square" class="size-7 mb-2 opacity-50" />
            {{ t('task.drawer.emptyComments') }}
          </div>
          <div v-else class="space-y-3.5">
            <div v-for="c in comments" :key="c.id" class="flex gap-2.5">
              <UAvatar
                :src="c.authorAvatar || undefined"
                :alt="c.authorName || t('task.drawer.unknownUser')"
                :text="avatarText(c)"
                size="sm"
              />
              <div class="flex-1 min-w-0">
                <div class="flex flex-wrap items-baseline gap-x-2">
                  <span class="text-sm font-medium">{{ c.authorName || t('task.drawer.deletedUser') }}</span>
                  <span class="text-xs text-muted">{{ c.createdAt }}</span>
                </div>
                <p class="text-sm whitespace-pre-wrap break-words mt-0.5">{{ c.content }}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </template>

    <template #footer>
      <div v-if="task" class="w-full min-w-0">
        <template v-if="can('task.comment')">
          <div class="relative">
            <!-- @提及候选面板 -->
            <div
              v-if="mentionOpen"
              class="absolute bottom-full left-0 mb-1 w-64 max-h-56 overflow-y-auto rounded-md border border-default bg-default shadow-lg z-50"
            >
              <p v-if="mentionCandidates.length === 0" class="px-3 py-2 text-xs text-muted">
                {{ t('task.drawer.mentionNoMatch') }}
              </p>
              <button
                v-for="(m, i) in mentionCandidates"
                :key="m.id"
                type="button"
                class="w-full flex items-center gap-2 px-3 py-1.5 text-left text-sm hover:bg-elevated"
                :class="i === mentionActiveIndex ? 'bg-elevated' : ''"
                @mousedown.prevent="selectMention(m)"
                @mouseenter="mentionActiveIndex = i"
              >
                <UAvatar :src="m.avatar || undefined" :alt="displayName(m)" size="2xs" />
                <span class="truncate">{{ displayName(m) }}</span>
                <span class="text-xs text-muted truncate ml-auto">{{ m.userName }}</span>
              </button>
            </div>
            <UTextarea
              ref="commentInput"
              v-model="newContent"
              :rows="3"
              :placeholder="t('task.drawer.commentPlaceholder')"
              class="w-full"
              @input="onCommentInput"
              @keydown="onCommentKeydown"
              @blur="mentionOpen = false"
            />
          </div>
          <div class="flex items-center justify-between mt-2">
            <span class="text-xs text-muted">{{ t('task.drawer.mentionHint') }}</span>
            <UButton
              :label="t('task.drawer.sendComment')"
              icon="i-lucide-send"
              :loading="sending"
              :disabled="!newContent.trim()"
              @click="submitComment"
            />
          </div>
        </template>
        <p v-else class="text-center text-xs text-muted">{{ t('task.drawer.noCommentPermission') }}</p>
      </div>
    </template>
  </USlideover>
</template>

<style scoped></style>
