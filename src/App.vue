<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Gift,
  Plus,
  ReceiptText,
  Settings2,
  ShieldCheck,
  TrendingUp,
  Trash2,
  X,
} from "@lucide/vue";
import { useRegisterSW } from "virtual:pwa-register/vue";
import db from "./db";
import {
  localDate,
  money,
  parseBackup,
  parseMoney,
  shareAmount,
  validDate,
  type Entry,
  type RecordKind,
} from "./records";

const entries = ref<Entry[]>([]);
const loading = ref(true);
const error = ref("");
const notice = ref("");
const month = ref(localDate().slice(0, 7));
const filter = ref<"all" | RecordKind>("all");
const editor = ref<HTMLDialogElement>();
const settings = ref<HTMLDialogElement>();
const detail = ref<HTMLDialogElement>();
const selected = ref<Entry>();
const kind = ref<RecordKind>("performance");
const amount = ref("");
const people = ref("1");
const date = ref(localDate());
const note = ref("");
const formError = ref("");
const saving = ref(false);
const editingId = ref<string>();
const importInput = ref<HTMLInputElement>();
const lastBackup = ref("");
try {
  lastBackup.value = localStorage.getItem("yifen-last-backup") || "";
} catch {
  /* Backup history is optional when storage is restricted. */
}
const { needRefresh, updateServiceWorker } = useRegisterSW();
const current = computed(() =>
  entries.value.filter((e) => e.date.startsWith(month.value)),
);
const total = computed(() =>
  current.value.reduce((sum, e) => sum + e.amountCents, 0),
);
const performance = computed(() =>
  current.value
    .filter((e) => e.kind === "performance")
    .reduce((sum, e) => sum + e.amountCents, 0),
);
const rewards = computed(() => total.value - performance.value);
const activeDays = computed(
  () => new Set(current.value.map((e) => e.date)).size,
);
const visible = computed(() =>
  current.value
    .filter((e) => filter.value === "all" || e.kind === filter.value)
    .sort(
      (a, b) =>
        b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt),
    ),
);
const groups = computed(() =>
  [...new Set(visible.value.map((e) => e.date))].map((date) => ({
    date,
    entries: visible.value.filter((e) => e.date === date),
  })),
);
const preview = computed(() => {
  try {
    return shareAmount(
      parseMoney(amount.value),
      kind.value === "reward" ? 1 : Number(people.value),
    );
  } catch {
    return null;
  }
});
const monthLabel = computed(
  () =>
    `${Number(month.value.slice(0, 4))} 年 ${Number(month.value.slice(5))} 月`,
);

async function load() {
  entries.value = await db.entries.toArray();
}
onMounted(async () => {
  try {
    await load();
  } catch {
    error.value = "无法读取本地数据，请检查浏览器是否允许网站存储后重试。";
  } finally {
    loading.value = false;
  }
});
function flash(message: string) {
  notice.value = message;
  window.setTimeout(() => {
    if (notice.value === message) notice.value = "";
  }, 4000);
}
function moveMonth(step: number) {
  const [y, m] = month.value.split("-").map(Number);
  const d = new Date(y!, m! - 1 + step, 1);
  if (d.getFullYear() >= 1900 && d.getFullYear() <= 9999)
    month.value = localDate(d).slice(0, 7);
}
function dayLabel(value: string) {
  if (value === localDate()) return "今天";
  const d = new Date(value + "T12:00:00");
  return `${d.getMonth() + 1} 月 ${d.getDate()} 日`;
}
function weekday(value: string) {
  return new Date(value + "T12:00:00").toLocaleDateString("zh-CN", {
    weekday: "long",
  });
}
function openEditor(entry?: Entry) {
  editingId.value = entry?.id;
  kind.value = entry?.kind || "performance";
  amount.value = entry ? (entry.totalCents / 100).toFixed(2) : "";
  people.value = String(entry?.people || 1);
  date.value = entry?.date || localDate();
  note.value = entry?.note || "";
  formError.value = "";
  detail.value?.close();
  editor.value?.showModal();
}
async function save() {
  if (saving.value) return;
  try {
    const totalCents = parseMoney(amount.value);
    const count = kind.value === "reward" ? 1 : Number(people.value);
    const amountCents = shareAmount(totalCents, count);
    if (!validDate(date.value)) throw new Error("请选择有效日期");
    if (note.value.trim().length > 200) throw new Error("备注不能超过 200 字");
    saving.value = true;
    const previous = entries.value.find((e) => e.id === editingId.value);
    const entry: Entry = {
      id: previous?.id || crypto.randomUUID(),
      kind: kind.value,
      totalCents,
      people: count,
      amountCents,
      date: date.value,
      note: note.value.trim(),
      createdAt: previous?.createdAt || new Date().toISOString(),
    };
    await db.entries.put(entry);
    await load();
    month.value = date.value.slice(0, 7);
    filter.value = "all";
    editor.value?.close();
    flash(previous ? "记录已更新" : "记好啦，每一份努力都算数");
  } catch (e) {
    formError.value = e instanceof Error ? e.message : "保存失败，请重试";
  } finally {
    saving.value = false;
  }
}
function openDetail(entry: Entry) {
  selected.value = entry;
  detail.value?.showModal();
}
async function deleteEntry() {
  if (!selected.value || !window.confirm("确定删除这笔记录？删除后无法撤销。"))
    return;
  try {
    await db.entries.delete(selected.value.id);
    await load();
    detail.value?.close();
    flash("记录已删除");
  } catch {
    error.value = "删除失败，请重试";
  }
}
async function exportBackup() {
  try {
    const records = await db.entries.toArray();
    const blob = new Blob(
      [
        JSON.stringify(
          {
            app: "yifen",
            version: 1,
            exportedAt: new Date().toISOString(),
            records,
          },
          null,
          2,
        ),
      ],
      { type: "application/json" },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `一份备份-${localDate()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    lastBackup.value = localDate();
    try {
      localStorage.setItem("yifen-last-backup", lastBackup.value);
    } catch {
      /* The exported file remains available. */
    }
    flash("已生成备份，请确认文件已保存");
  } catch {
    error.value = "备份生成失败，请重试";
  }
}
async function importBackup(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  try {
    if (file.size > 25 * 1024 * 1024) throw new Error("备份文件不能超过 25 MB");
    const records = parseBackup(await file.text());
    const ids = new Set(entries.value.map((e) => e.id));
    const fresh = records.filter((e) => !ids.has(e.id));
    if (
      !window.confirm(
        `备份含 ${records.length} 笔记录，将新增 ${fresh.length} 笔。已有记录保持原样，是否导入？`,
      )
    )
      return;
    await db.transaction("rw", db.entries, async () => {
      await db.entries.bulkAdd(fresh);
    });
    await load();
    flash(`已导入 ${fresh.length} 笔记录`);
  } catch (e) {
    error.value = e instanceof Error ? e.message : "导入失败，未更改数据";
  } finally {
    input.value = "";
  }
}
function backdrop(event: MouseEvent) {
  if (event.target === event.currentTarget)
    (event.currentTarget as HTMLDialogElement).close();
}
</script>

<template>
  <div class="app-shell">
    <header class="topbar">
      <a class="brand" href="#" aria-label="一份首页"
        ><span class="brand-mark"><ReceiptText :size="24" /></span
        ><span>一份<span class="brand-sub">个人业绩工作簿</span></span></a
      >
      <button
        class="icon-button settings-button"
        aria-label="设置与备份"
        @click="settings?.showModal()"
      >
        <Settings2 :size="21" />
      </button>
    </header>
    <main>
      <div class="page-heading">
        <div>
          <div class="eyebrow"><span></span> 把努力，记在这里</div>
          <h1>我的业绩<span class="heading-dot">.</span></h1>
        </div>
        <button class="primary desktop-add" @click="openEditor()">
          <Plus :size="19" />记一笔
        </button>
      </div>
      <div v-if="error" class="error-banner" role="alert">
        {{ error
        }}<button aria-label="关闭提示" @click="error = ''">
          <X :size="18" />
        </button>
      </div>
      <div v-if="needRefresh" class="update-banner">
        新版本已准备好<button @click="updateServiceWorker()">立即更新</button>
      </div>
      <section class="overview" aria-label="月度汇总">
        <div class="summary-main">
          <div class="month-row">
            <div class="month-picker">
              <button
                class="month-arrow"
                aria-label="上个月"
                @click="moveMonth(-1)"
              >
                <ChevronLeft :size="18" /></button
              ><label class="month-label"
                ><CalendarDays :size="16" /><span>{{ monthLabel }}</span
                ><input
                  v-model="month"
                  aria-label="选择月份"
                  type="month"
                  min="1900-01"
                  max="9999-12"
                  @change="month = month || localDate().slice(0, 7)" /></label
              ><button
                class="month-arrow"
                aria-label="下个月"
                @click="moveMonth(1)"
              >
                <ChevronRight :size="18" />
              </button>
            </div>
            <span class="live-label"><span></span>月度概览</span>
          </div>
          <p class="total-label">本月计入金额</p>
          <div class="total-number"><span>¥</span>{{ money(total) }}</div>
          <div class="summary-foot">
            <span><span class="small-dot"></span>每一份积累，都在向前</span
            ><span
              >{{ current.length }} 笔记录 <span class="foot-separator">/</span>
              {{ activeDays }} 天有收获</span
            >
          </div>
        </div>
        <div class="breakdown">
          <div class="breakdown-item">
            <span class="stat-icon blue"><TrendingUp :size="21" /></span>
            <div>
              <span class="stat-label">业绩收入</span
              ><strong><small>¥</small> {{ money(performance) }}</strong
              ><span class="stat-caption">多人业绩，仅计入你的一份</span>
            </div>
          </div>
          <div class="breakdown-item">
            <span class="stat-icon mint"><Gift :size="21" /></span>
            <div>
              <span class="stat-label">奖励收入</span
              ><strong><small>¥</small> {{ money(rewards) }}</strong
              ><span class="stat-caption">属于你的额外收获</span>
            </div>
          </div>
        </div>
      </section>
      <section class="records-section" aria-labelledby="records-title">
        <div class="section-top">
          <div class="section-title">
            <h2 id="records-title">收获明细</h2>
            <span>{{ current.length }}</span>
          </div>
          <div class="filters" aria-label="筛选记录">
            <button
              v-for="option in [
                ['all', '全部'],
                ['performance', '业绩'],
                ['reward', '奖励'],
              ] as const"
              :key="option[0]"
              :class="{ active: filter === option[0] }"
              :aria-pressed="filter === option[0]"
              @click="filter = option[0]"
            >
              {{ option[1] }}
            </button>
          </div>
        </div>
        <div v-if="loading" class="empty-state"><p>正在打开你的工作簿…</p></div>
        <div v-else-if="!visible.length" class="empty-state">
          <div class="empty-art">
            <span class="empty-paper"
              ><ReceiptText :size="36" :stroke-width="1.4" /></span
            ><span class="empty-spark">✦</span>
          </div>
          <h3>
            {{ current.length ? "这个月还没有这类记录" : "收获，从第一笔开始" }}
          </h3>
          <p>
            {{
              current.length
                ? "试试其他分类，或记下一笔新的收获。"
                : "记下你的业绩和奖励，让每一份努力都有迹可循。"
            }}
          </p>
          <button class="empty-add" @click="openEditor()">
            <Plus :size="17" />记下第一笔
          </button>
        </div>
        <div v-else class="record-groups">
          <div v-for="group in groups" :key="group.date" class="record-group">
            <div class="date-heading">
              <span
                >{{ dayLabel(group.date)
                }}<small>{{ weekday(group.date) }}</small></span
              ><span
                >¥
                {{
                  money(
                    group.entries.reduce((sum, e) => sum + e.amountCents, 0),
                  )
                }}</span
              >
            </div>
            <button
              v-for="entry in group.entries"
              :key="entry.id"
              class="record-row"
              @click="openDetail(entry)"
            >
              <span
                class="record-icon"
                :class="entry.kind === 'performance' ? 'blue' : 'mint'"
                ><TrendingUp
                  v-if="entry.kind === 'performance'"
                  :size="21" /><Gift v-else :size="21" /></span
              ><span class="record-info"
                ><strong>{{
                  entry.note ||
                  (entry.kind === "performance" ? "业绩收入" : "奖励收入")
                }}</strong
                ><small v-if="entry.kind === 'performance'"
                  >总额 ¥{{ money(entry.totalCents) }}<span>·</span
                  >{{ entry.people }} 人均分</small
                ><small v-else>奖励<span>·</span>全额计入</small></span
              ><span class="record-value"
                >+{{ money(entry.amountCents)
                }}<small>{{
                  entry.kind === "performance" ? "我的一份" : "奖励"
                }}</small></span
              ><ChevronRight class="row-chevron" :size="16" />
            </button>
          </div>
        </div>
      </section>
      <footer class="page-footer">
        <ShieldCheck :size="14" /><span>数据保存在本机，记得定期备份</span
        ><button @click="settings?.showModal()">
          去备份<ArrowUpRight :size="13" />
        </button>
      </footer>
    </main>
    <div class="mobile-action">
      <button class="primary" @click="openEditor()">
        <Plus :size="21" />记一笔<span>记录新的收获</span>
      </button>
    </div>
    <div v-if="notice" class="toast" role="status">
      <Check :size="18" />{{ notice }}
    </div>

    <dialog
      ref="editor"
      aria-label="记录业绩或奖励"
      class="sheet editor-sheet"
      @click="backdrop"
    >
      <div class="sheet-content">
        <div class="sheet-handle"></div>
        <div class="sheet-heading">
          <div>
            <span class="eyebrow">留住每一份收获</span>
            <h2>{{ editingId ? "编辑记录" : "记一笔" }}</h2>
          </div>
          <button
            type="button"
            class="icon-button"
            aria-label="关闭新增弹窗"
            @click="editor?.close()"
          >
            <X :size="21" />
          </button>
        </div>
        <form @submit.prevent="save">
          <div class="kind-switch">
            <button
              type="button"
              :class="{ active: kind === 'performance' }"
              :aria-pressed="kind === 'performance'"
              @click="kind = 'performance'"
            >
              <TrendingUp :size="19" />业绩</button
            ><button
              type="button"
              :class="{ active: kind === 'reward' }"
              :aria-pressed="kind === 'reward'"
              @click="kind = 'reward'"
            >
              <Gift :size="19" />奖励
            </button>
          </div>
          <label class="amount-label" for="amount">{{
            kind === "performance" ? "这笔业绩总金额" : "奖励金额"
          }}</label>
          <div class="amount-field">
            <span>¥</span
            ><input
              id="amount"
              v-model="amount"
              type="text"
              inputmode="decimal"
              placeholder="0.00"
              autocomplete="off"
              maxlength="15"
              required
            />
          </div>
          <label v-if="kind === 'performance'" class="form-field"
            >参与人数
            <div class="people-field">
              <input
                v-model="people"
                type="number"
                inputmode="numeric"
                min="1"
                max="10000"
                step="1"
                required
              /><span>人（包括自己）</span>
            </div></label
          >
          <div class="share-preview">
            <span
              >{{ kind === "performance" ? "我的一份" : "本次计入"
              }}<small v-if="kind === 'performance'"
                >总金额 ÷ 参与人数，四舍五入至分</small
              ><small v-else>奖励全额计入</small></span
            ><strong>¥ {{ preview === null ? "0.00" : money(preview) }}</strong>
          </div>
          <div class="form-bottom">
            <label class="form-field"
              >记录日期<input
                v-model="date"
                type="date"
                min="1900-01-01"
                max="9999-12-31"
                required /></label
            ><label class="form-field"
              >备注<span class="optional">选填</span
              ><input
                v-model="note"
                type="text"
                placeholder="给这笔收获加个备注"
                maxlength="200"
            /></label>
          </div>
          <p v-if="formError" class="form-error" role="alert">
            {{ formError }}
          </p>
          <button class="primary save-button" type="submit" :disabled="saving">
            <Check :size="19" />{{ saving ? "正在保存…" : "保存记录" }}
          </button>
          <p class="sheet-note">
            <ShieldCheck :size="13" />仅保存在你的设备，离线也能记
          </p>
        </form>
      </div>
    </dialog>

    <dialog
      ref="settings"
      aria-label="设置与备份"
      class="sheet"
      @click="backdrop"
    >
      <div class="sheet-content">
        <div class="sheet-handle"></div>
        <div class="sheet-heading">
          <div>
            <span class="eyebrow">你的随身工作簿</span>
            <h2>设置与备份</h2>
          </div>
          <button
            class="icon-button"
            aria-label="关闭设置"
            @click="settings?.close()"
          >
            <X :size="21" />
          </button>
        </div>
        <div class="backup-info">
          <ShieldCheck :size="25" />
          <h3>收获值得妥善保存</h3>
          <p>记录保存在当前设备。换手机、清除浏览器数据前，请先导出备份。</p>
          <small>{{
            lastBackup
              ? `上次生成备份：${lastBackup}（请确认文件已保存）`
              : "还没有生成过备份"
          }}</small>
        </div>
        <button class="settings-row" @click="exportBackup">
          <ArrowDownToLine :size="21" /><span
            ><strong>导出完整备份</strong
            ><small
              >将全部 {{ entries.length }} 笔记录保存为 JSON 文件</small
            ></span
          ><ChevronRight :size="17" /></button
        ><button class="settings-row" @click="importInput?.click()">
          <ArrowUpFromLine :size="21" /><span
            ><strong>从备份恢复</strong
            ><small>合并新记录，已有记录保持原样</small></span
          ><ChevronRight :size="17" /></button
        ><input
          ref="importInput"
          type="file"
          accept=".json,application/json"
          hidden
          @change="importBackup"
        />
        <div class="install-help">
          <h3>放到手机桌面</h3>
          <p>iPhone：用 Safari 打开，点击分享 → 添加到主屏幕。</p>
          <p>
            Android：在浏览器菜单中选择“安装应用”或“添加到主屏幕”。首次联网打开后，即可离线使用。
          </p>
        </div>
        <p class="version">一份 · 业绩工作簿 v1.0</p>
      </div>
    </dialog>

    <dialog ref="detail" aria-label="记录详情" class="sheet" @click="backdrop">
      <div v-if="selected" class="sheet-content">
        <div class="sheet-handle"></div>
        <div class="sheet-heading">
          <h2>记录详情</h2>
          <button
            class="icon-button"
            aria-label="关闭详情"
            @click="detail?.close()"
          >
            <X :size="21" />
          </button>
        </div>
        <div class="detail-amount">
          <span>{{
            selected.kind === "performance" ? "我的一份" : "奖励收入"
          }}</span
          ><strong>¥ {{ money(selected.amountCents) }}</strong>
        </div>
        <dl class="detail-list">
          <div>
            <dt>类型</dt>
            <dd>{{ selected.kind === "performance" ? "业绩" : "奖励" }}</dd>
          </div>
          <div>
            <dt>
              {{ selected.kind === "performance" ? "业绩总金额" : "奖励金额" }}
            </dt>
            <dd>¥ {{ money(selected.totalCents) }}</dd>
          </div>
          <div v-if="selected.kind === 'performance'">
            <dt>参与人数</dt>
            <dd>{{ selected.people }} 人（含自己）</dd>
          </div>
          <div>
            <dt>日期</dt>
            <dd>{{ selected.date }}</dd>
          </div>
          <div>
            <dt>备注</dt>
            <dd>{{ selected.note || "无" }}</dd>
          </div>
        </dl>
        <button class="primary save-button" @click="openEditor(selected)">
          编辑记录</button
        ><button class="delete-button" @click="deleteEntry">
          <Trash2 :size="16" />删除这笔记录
        </button>
      </div>
    </dialog>
  </div>
</template>
