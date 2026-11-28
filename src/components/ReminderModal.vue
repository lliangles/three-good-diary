<template>
  <div class="modal-backdrop" @click.self="emit('close')">
    <div class="modal-sheet" role="dialog" aria-modal="true" aria-labelledby="reminder-title">
      <div class="modal-top">
        <h3 id="reminder-title"><PhBell :size="17" weight="duotone" /> 每日提醒</h3>
        <button type="button" class="close-btn" aria-label="關閉" @click="emit('close')">
          <PhX :size="16" weight="bold" />
        </button>
      </div>

      <label class="setting-row">
        <span>在 LINE 提醒我寫日記</span>
        <input v-model="enabled" type="checkbox" role="switch" class="switch" />
      </label>

      <label class="setting-row" :class="{ dimmed: !enabled }">
        <span>提醒時段</span>
        <select v-model.number="hour" class="hour-select" :disabled="!enabled">
          <option v-for="h in HOURS" :key="h" :value="h">{{ formatReminderWindow(h) }}</option>
        </select>
      </label>

      <p class="hint">
        提醒會在所選時段內送達（台北時間）。一天最多提醒一次，當天已經寫過日記就不會打擾你；時段若今天已經過了，從明天開始生效。
      </p>

      <p v-if="errorMsg" class="error-msg" role="alert">{{ errorMsg }}</p>

      <button type="button" class="btn btn-primary full-btn" :disabled="saving" @click="save">
        {{ saving ? '儲存中…' : '儲存設定' }}
      </button>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue';
import { PhBell, PhX } from '@phosphor-icons/vue';
import { useApi } from '../composables/useApi.js';
import {
  formatReminderWindow,
  REMINDER_HOUR_DEFAULT,
  REMINDER_HOUR_MAX,
  REMINDER_HOUR_MIN
} from '../../shared/reminder.js';

const props = defineProps({
  reminderEnabled: { type: Boolean, default: true },
  reminderHour: { type: Number, default: REMINDER_HOUR_DEFAULT }
});

const emit = defineEmits(['close', 'saved', 'notify']);

const HOURS = Array.from(
  { length: REMINDER_HOUR_MAX - REMINDER_HOUR_MIN + 1 },
  (_, i) => REMINDER_HOUR_MIN + i
);

const { updateReminder } = useApi();
const enabled = ref(props.reminderEnabled);
const hour = ref(props.reminderHour);
const saving = ref(false);
const errorMsg = ref('');

async function save() {
  saving.value = true;
  errorMsg.value = '';
  try {
    const res = await updateReminder({ reminder_enabled: enabled.value, reminder_hour: hour.value });
    emit('saved', { reminder_enabled: res.reminder_enabled, reminder_hour: res.reminder_hour });
    emit('notify', res.message);
    emit('close');
  } catch (err) {
    errorMsg.value = err.message || '儲存失敗，請再試一次';
  } finally {
    saving.value = false;
  }
}
</script>

<style scoped>
.modal-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 14px;
}

.modal-top h3 {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  font-size: 16px;
  font-weight: 800;
  color: var(--gold-900);
}

.close-btn {
  width: 32px;
  height: 32px;
  border-radius: 999px;
  border: 1px solid rgba(188, 143, 90, 0.25);
  background: #F0E9DC;
  color: var(--text-sub);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.setting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 56px;
  padding: 10px 14px;
  margin-bottom: 10px;
  border-radius: 16px;
  background: #FDFBF7;
  border: 1px solid #E8D4B0;
  font-size: 14px;
  font-weight: 700;
  color: var(--text-main);
}

.setting-row.dimmed {
  opacity: 0.55;
}

.switch {
  appearance: none;
  -webkit-appearance: none;
  position: relative;
  flex-shrink: 0;
  width: 48px;
  height: 28px;
  margin: 0;
  border-radius: 999px;
  background: #D8CFBF;
  cursor: pointer;
  transition: background 0.18s ease;
}

.switch::after {
  content: '';
  position: absolute;
  top: 3px;
  left: 3px;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: #FDFBF7;
  box-shadow: 0 2px 5px rgba(74, 58, 46, 0.25);
  transition: transform 0.18s ease;
}

.switch:checked {
  background: #7A9471;
}

.switch:checked::after {
  transform: translateX(20px);
}

.hour-select {
  font-family: inherit;
  font-size: 16px;
  font-weight: 700;
  color: var(--gold-900);
  background: #FAF5EC;
  border: 1px solid rgba(188, 143, 90, 0.35);
  border-radius: 12px;
  padding: 7px 10px;
}

.hint {
  margin: 0 2px 14px;
  font-size: 12px;
  color: var(--text-sub);
}

.error-msg {
  margin: 0 2px 10px;
  font-size: 13px;
  font-weight: 700;
  color: #9C4040;
}

.full-btn {
  width: 100%;
}
</style>
