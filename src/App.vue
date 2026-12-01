<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { ArrowUpRight, LayoutGrid, NotebookPen, ReceiptText, ShieldCheck, Wallet } from "@lucide/vue";
import { useRegisterSW } from "virtual:pwa-register/vue";
import PerformanceModule from "./PerformanceModule.vue";
import { resolveModule } from "./navigation";

const activeModule = ref(resolveModule(window.location.hash));
const { needRefresh, updateServiceWorker } = useRegisterSW();
function syncModule() {
  activeModule.value = resolveModule(window.location.hash);
}
onMounted(() => window.addEventListener("hashchange", syncModule));
onUnmounted(() => window.removeEventListener("hashchange", syncModule));
</script>

<template>
  <div v-if="needRefresh" class="app-shell">
    <div class="update-banner" role="status">
      新版本已准备好，请先完成当前编辑。
      <button @click="updateServiceWorker()">立即更新</button>
    </div>
  </div>
  <div v-if="activeModule === 'home'" class="app-shell workbench">
    <header class="topbar">
      <a class="brand" href="#/" aria-label="工作台首页">
        <span class="brand-mark"><LayoutGrid :size="24" /></span>
        <span>工作台<span class="brand-sub">你的日常工具箱</span></span>
      </a>
      <span class="workbench-tag">本地优先 · 离线可用</span>
    </header>
    <main>
      <div class="page-heading">
        <div>
          <div class="eyebrow"><span></span> 工作与生活，都有条理</div>
          <h1>我的工作台<span class="heading-dot">.</span></h1>
          <p class="workbench-intro">把常用的小工具放在一起，从这里开始。</p>
        </div>
      </div>
      <section aria-labelledby="tools-title">
        <div class="section-top">
          <div class="section-title"><h2 id="tools-title">全部工具</h2></div>
          <span class="workbench-tag">1 个可用工具</span>
        </div>
        <div class="tool-grid">
          <a class="tool-card tool-available" href="#/performance">
            <span class="stat-icon blue"><ReceiptText :size="24" /></span>
            <span class="tool-status">可使用</span>
            <h3>业绩工作簿</h3>
            <p>记录业绩与奖励，自动计算你的一份，按月查看每一笔收获。</p>
            <span class="tool-action">打开工作簿 <ArrowUpRight :size="16" /></span>
          </a>
          <article class="tool-card tool-pending">
            <span class="stat-icon mint"><Wallet :size="24" /></span>
            <span class="tool-status">待加入</span>
            <h3>记账</h3>
            <p>记录日常收支，让每一笔花费都有迹可循。</p>
            <span class="tool-action">尚未开放</span>
          </article>
          <article class="tool-card tool-pending">
            <span class="stat-icon blue"><NotebookPen :size="24" /></span>
            <span class="tool-status">待加入</span>
            <h3>记事本</h3>
            <p>随手记下想法和重要事项，留住每一个灵感。</p>
            <span class="tool-action">尚未开放</span>
          </article>
        </div>
      </section>
      <footer class="page-footer">
        <ShieldCheck :size="14" /><span>业绩数据仅保存在当前浏览器，请在工作簿内定期备份</span>
      </footer>
    </main>
  </div>
  <KeepAlive>
    <PerformanceModule v-if="activeModule === 'performance'" />
  </KeepAlive>
</template>
