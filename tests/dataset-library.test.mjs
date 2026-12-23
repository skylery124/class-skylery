import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import {
  datasetLibraryMarkup,
  escapeHtml,
  renderDatasetLibrary,
  renderExperimentSampleSwitcher,
} from "../public/assets/js/dataset-library.js";
import {
  EXPERIMENT_SAMPLE_GROUPS,
  SAMPLE_LIBRARY,
} from "../public/assets/js/samples.js";

const libraryCssUrl = new URL("../public/assets/css/dataset-library.css", import.meta.url);

test("renders all five experiment groups and ten complete dataset cards", () => {
  const html = datasetLibraryMarkup();

  assert.equal(EXPERIMENT_SAMPLE_GROUPS.length, 5);
  assert.equal(SAMPLE_LIBRARY.length, 10);
  assert.equal((html.match(/data-library-group="/g) || []).length, 5);
  assert.equal((html.match(/data-library-card="/g) || []).length, 10);
  assert.equal((html.match(/class="dataset-card is-foundation"/g) || []).length, 5);
  assert.equal((html.match(/class="dataset-card is-advanced"/g) || []).length, 5);

  for (const sample of SAMPLE_LIBRARY) {
    assert.match(html, new RegExp(`data-library-card="${sample.id}"`));
    assert.match(
      html,
      new RegExp(
        `data-library-sample="${sample.id}"[\\s\\S]*?data-library-experiment="${sample.experiment}"`,
      ),
    );
    assert.ok(html.includes(escapeHtml(sample.name)), `${sample.id} 应显示数据名称`);
    assert.ok(html.includes(escapeHtml(sample.description)), `${sample.id} 应显示数据说明`);
    assert.ok(html.includes(escapeHtml(sample.teachingPrompt)), `${sample.id} 应显示教学提示`);
    for (const tag of sample.tags) {
      assert.ok(html.includes(escapeHtml(tag)), `${sample.id} 应显示标签 ${tag}`);
    }
  }

  for (const group of EXPERIMENT_SAMPLE_GROUPS) {
    assert.ok(html.includes(`data-library-group="${group.experiment}"`));
    assert.ok(html.includes(escapeHtml(group.title)));
  }

  assert.match(html, /载入这份数据/);
  assert.match(html, /10<\/strong>\s*<span>份数据<\/span>/);
});

test("renderDatasetLibrary writes the generated markup into the target", () => {
  const target = { innerHTML: "" };
  const html = renderDatasetLibrary(target);

  assert.equal(target.innerHTML, html);
  assert.match(target.innerHTML, /class="dataset-library"/);
  assert.doesNotMatch(target.innerHTML, /undefined|null/);

  const fallback = renderDatasetLibrary(null);
  assert.match(fallback, /data-library-card="computer"/);
});

test("escapes untrusted dataset text before interpolating it into HTML", () => {
  assert.equal(
    escapeHtml(`& < > " ' /`),
    "&amp; &lt; &gt; &quot; &#39; /",
  );

  const attack = `"><img src=x onerror="globalThis.pwned=1"><script>pwn()</script>&'`;
  const hostileSample = {
    id: `sample-${attack}`,
    name: `名称${attack}`,
    description: `描述${attack}`,
    rows: attack,
    columns: attack,
    level: `进阶${attack}`,
    tags: [`标签${attack}`],
    teachingPrompt: `提示${attack}`,
  };
  const hostileGroup = {
    experiment: `组-${attack}`,
    title: `实验${attack}`,
    samples: [{ id: hostileSample.id }],
  };
  const html = datasetLibraryMarkup({
    groups: [hostileGroup],
    samples: [hostileSample],
  });

  const escapedAttack = escapeHtml(attack);
  assert.ok(html.includes(escapeHtml(hostileSample.id)));
  assert.ok(html.includes(escapeHtml(hostileSample.name)));
  assert.ok(html.includes(escapeHtml(hostileSample.description)));
  assert.ok(html.includes(escapeHtml(hostileSample.rows)));
  assert.ok(html.includes(escapeHtml(hostileSample.columns)));
  assert.ok(html.includes(escapeHtml(hostileSample.level)));
  assert.ok(html.includes(escapeHtml(hostileSample.tags[0])));
  assert.ok(html.includes(escapeHtml(hostileSample.teachingPrompt)));
  assert.ok(html.includes(escapedAttack));
  assert.doesNotMatch(html, /<img\b|<script\b/i);
  assert.doesNotMatch(html, /"\s+onerror=/i);
});

test("experiment switcher marks only the active sample and supports uploaded data", () => {
  const activeHtml = renderExperimentSampleSwitcher("gower", "computer");
  assert.match(activeHtml, /data-library-switcher="gower"/);
  assert.match(activeHtml, /当前数据[\s\S]*?<strong>购买电脑决策<\/strong>/);
  assert.match(activeHtml, /基础示例 · 14 行 · 全类别属性/);
  assert.match(
    activeHtml,
    /class="dataset-switcher__option is-active"[\s\S]*?data-library-sample="computer"[\s\S]*?aria-pressed="true"/,
  );
  assert.match(
    activeHtml,
    /class="dataset-switcher__option"[\s\S]*?data-library-sample="candidates"[\s\S]*?aria-pressed="false"/,
  );
  assert.equal((activeHtml.match(/is-active/g) || []).length, 1);
  assert.equal((activeHtml.match(/data-library-sample="/g) || []).length, 2);

  const uploadedHtml = renderExperimentSampleSwitcher("gower", "");
  assert.match(uploadedHtml, /<strong>自定义上传数据<\/strong>/);
  assert.match(uploadedHtml, /正在使用你上传的数据/);
  assert.equal((uploadedHtml.match(/is-active/g) || []).length, 0);
  assert.equal((uploadedHtml.match(/aria-pressed="false"/g) || []).length, 2);

  const unrelatedId = renderExperimentSampleSwitcher("pca", "computer");
  assert.match(unrelatedId, /<strong>自定义上传数据<\/strong>/);
  assert.equal((unrelatedId.match(/is-active/g) || []).length, 0);
});

test("experiment switcher accepts the cluster alias and returns empty markup for unknown labs", () => {
  const aliasHtml = renderExperimentSampleSwitcher("cluster", "mall");
  assert.match(aliasHtml, /data-library-switcher="clustering"/);
  assert.match(aliasHtml, /<strong>会员消费画像<\/strong>/);
  assert.match(
    aliasHtml,
    /class="dataset-switcher__option is-active"[\s\S]*?data-library-sample="mall"[\s\S]*?aria-pressed="true"/,
  );
  assert.equal((aliasHtml.match(/data-library-sample="/g) || []).length, 2);

  assert.equal(renderExperimentSampleSwitcher("unknown", "mall"), "");
  assert.equal(renderExperimentSampleSwitcher(null, "mall"), "");
});

test("dataset library stylesheet keeps card and switcher layouts compact on mobile", async () => {
  const css = await readFile(libraryCssUrl, "utf8");
  assert.match(css, /\.dataset-library-section\s*\{[\s\S]*?width: min\(calc\(100% - 64px\), 1420px\)/);
  assert.match(css, /\.dataset-library\s*\{/);
  assert.match(css, /\.dataset-card\.is-advanced/);
  assert.match(css, /\.dataset-switcher__option\.is-active/);
  assert.match(css, /@media \(max-width: 1030px\)[\s\S]*?\.dataset-library-section/);
  assert.match(css, /@media \(max-width: 760px\)/);
  assert.match(css, /@media \(max-width: 430px\)/);
  assert.match(css, /overflow-wrap: anywhere/);
});
