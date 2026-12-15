<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import type { Notification } from '../utils/types';
import {
  fetchNotificationPageRequest,
  fetchUnreadCountRequest,
  markNotificationReadRequest,
  markAllNotificationsReadRequest,
} from '../api/notification';
import { loginStatus } from '../utils/useStorage';

const { t } = useI18n();
const router = useRouter();

const open = ref(false);
const unreadCount = ref(0);
const items = ref<Notification[]>([]);
const loading = ref(false);
const page = ref(1);
const hasMore = ref(false);
const PAGE_SIZE = 20;
const POLL_INTERVAL = 30_000;
let timer: number | undefined;

async function refreshUnread() {
  if (!loginStatus.value) return;
  const count = await fetchUnreadCountRequest();
  if (count != null) unreadCount.value = count;
}

async function loadPage(reset = false) {
  if (loading.value) return;
  loading.value = true;
  const next = reset ? 1 : page.value + 1;
  const data = await fetchNotificationPageRequest(next, PAGE_SIZE);
  loading.value = false;
  if (data == null) return;
  items.value = reset ? data : [...items.value, ...data];
  page.value = next;
  hasMore.value = data.length === PAGE_SIZE;
}

watch(open, (isOpen) => {
  if (isOpen) {
    loadPage(true);
    refreshUnread();
  }
});

onMounted(() => {
  refreshUnread();
  timer = window.setInterval(refreshUnread, POLL_INTERVAL);
});
onUnmounted(() => window.clearInterval(timer));

const statusLabel = computed<Record<string, string>>(() => ({
  Todo: t('task.status.todo'),
  InProgress: t('task.status.inProgress'),
  Review: t('task.status.review'),
  Completed: t('task.status.completed'),
}));

const typeIcon: Record<string, string> = {
  Mention: 'i-lucide-at-sign',
  TaskAssigned: 'i-lucide-user-plus',
  TaskStatusChanged: 'i-lucide-refresh-cw',
};

function message(n: Notification): string {
  const actor = n.actorName || t('notification.deletedActor');
  if (n.type === 'Mention')
    return t('notification.mention', { actor, task: n.taskTitle });
  if (n.type === 'TaskAssigned')
    return t('notification.assigned', { actor, task: n.taskTitle });
  return t('notification.statusChanged', {
    actor,
    task: n.taskTitle,
    status: statusLabel.value[n.newStatus ?? ''] ?? n.newStatus ?? '',
  });
}

async function onClickItem(n: Notification) {
  if (!n.isRead) {
    n.isRead = true;
    unreadCount.value = Math.max(0, unreadCount.value - 1);
    markNotificationReadRequest(n.id);
  }
  open.value = false;
  router.push({ path: '/task', query: { taskId: String(n.taskId) } });
}

async function markAll() {
  const err = await markAllNotificationsReadRequest();
  if (!err) {
    items.value.forEach((i) => (i.isRead = true));
    unreadCount.value = 0;
  }
}
</script>

<template>
  <UPopover v-model:open="open" :content="{ align: 'end', sideOffset: 8 }">
    <UChip :content="unreadCount > 99 ? '99+' : unreadCount" color="error" size="sm" :show="unreadCount > 0" inset>
      <UButton
        color="neutral"
        variant="ghost"
        icon="i-lucide-bell"
        :aria-label="t('notification.title')"
      />
    </UChip>
    <template #content>
      <div class="w-80 sm:w-96">
        <div class="flex items-center justify-between px-3 py-2 border-b border-default">
          <span class="text-sm font-medium">{{ t('notification.title') }}</span>
          <UButton
            :label="t('notification.markAllRead')"
            variant="link"
            size="xs"
            :disabled="unreadCount === 0"
            @click="markAll"
          />
        </div>
        <div class="max-h-96 overflow-y-auto">
          <div v-if="loading && items.length === 0" class="py-8 text-center text-sm text-muted">
            {{ t('notification.loading') }}
          </div>
          <div v-else-if="items.length === 0" class="flex flex-col items-center py-8 text-sm text-muted/60">
            <UIcon name="i-lucide-bell-off" class="size-7 mb-2 opacity-50" />
            {{ t('notification.empty') }}
          </div>
          <template v-else>
            <button
              v-for="n in items"
              :key="n.id"
              type="button"
              class="w-full text-left px-3 py-2.5 flex gap-2.5 hover:bg-elevated/50 transition-colors border-b border-default last:border-b-0"
              @click="onClickItem(n)"
            >
              <UIcon
                :name="typeIcon[n.type] || 'i-lucide-bell'"
                class="size-4 mt-0.5 shrink-0"
                :class="n.isRead ? 'text-muted/50' : 'text-primary'"
              />
              <div class="flex-1 min-w-0">
                <p class="text-sm leading-snug" :class="n.isRead ? 'text-muted' : ''">
                  {{ message(n) }}
                </p>
                <p v-if="n.type === 'Mention' && n.commentExcerpt" class="text-xs text-muted mt-0.5 truncate">
                  {{ n.commentExcerpt }}
                </p>
                <p class="text-xs text-muted/70 mt-0.5">{{ n.createdAt }}</p>
              </div>
              <span v-if="!n.isRead" class="size-2 rounded-full bg-primary shrink-0 mt-1.5" />
            </button>
            <div v-if="hasMore" class="p-2">
              <UButton
                :label="t('notification.loadMore')"
                variant="ghost"
                color="neutral"
                size="xs"
                block
                :loading="loading"
                @click="loadPage()"
              />
            </div>
          </template>
        </div>
      </div>
    </template>
  </UPopover>
</template>

<style scoped></style>