<script setup lang="ts">
import { nextTick, ref, useId } from "vue";
import { Check, ChevronDown } from "@lucide/vue";

const model = defineModel<number>({ required: true });
const emit = defineEmits<{ change: [] }>();
const options = ["主接待 · 实际应得 1/2", "副接待（门店已录入）· 应得 1/4，欠第三人 1/4", "第三人（门店未录入）· 应得 1/4，由副接待补给我"];
const open = ref(false);
const root = ref<HTMLDivElement>();
const trigger = ref<HTMLButtonElement>();
const id = useId();
function close() {
  open.value = false;
  trigger.value?.focus();
}
function choose(value: number) {
  if (model.value !== value) {
    model.value = value;
    emit("change");
  }
  close();
}
async function keyboard(event: KeyboardEvent) {
  if (event.key === "Escape" && open.value) {
    event.preventDefault();
    event.stopPropagation();
    close();
  }
  if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
  event.preventDefault();
  open.value = true;
  await nextTick();
  const buttons = root.value?.querySelectorAll<HTMLButtonElement>("[role=menuitemradio]");
  if (!buttons) return;
  const current = Array.from(buttons).indexOf(document.activeElement as HTMLButtonElement);
  const next = event.key === "Home" ? 0 : event.key === "End" ? 2 : current < 0 ? model.value : (current + (event.key === "ArrowDown" ? 1 : 2)) % 3;
  buttons[next]?.focus();
}
</script>

<template>
  <div ref="root" class="role-select" @keydown="keyboard" @focusout="event => { if (!root?.contains(event.relatedTarget as Node)) open = false; }">
    <button ref="trigger" type="button" class="role-trigger" aria-label="我的角色" aria-haspopup="menu" :aria-expanded="open" :aria-controls="id" @click="open = !open">
      <span>{{ options[model] }}</span><ChevronDown :size="16" />
    </button>
    <div v-show="open" :id="id" role="menu" aria-label="选择接待角色" class="role-menu">
      <button v-for="(option, index) in options" :key="index" type="button" role="menuitemradio" :aria-checked="model === index" @click="choose(index)">
        <span>{{ option }}</span><Check v-if="model === index" :size="16" />
      </button>
    </div>
  </div>
</template>

<style scoped>
.role-select { position: relative; margin-top: 9px; }
.role-trigger, .role-menu { background: #fff; color: #171717; border: 1px solid #e4e7ec; border-radius: 12px; }
.role-trigger, .role-menu button { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; padding: 13px; text-align: left; font-size: 13px; line-height: 1.6; }
.role-trigger svg, .role-menu svg { flex-shrink: 0; }
.role-menu { position: absolute; top: calc(100% + 6px); left: 0; right: 0; z-index: 10; padding: 5px; box-shadow: 0 8px 24px #18243b20; }
.role-menu button { background: #fff; color: #171717; border-radius: 8px; }
.role-menu button:hover, .role-menu button:focus-visible, .role-menu button[aria-checked="true"] { background: #f3f4f6; }
.role-menu button:active, .role-trigger:active { transform: none; }
</style>
