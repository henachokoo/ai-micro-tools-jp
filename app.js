(function () {
  "use strict";

  const STORAGE_KEY = "ai_micro_tools_jp_draft_v1";

  const TEMPLATES = {
    es:
      "【結論】私の強みは〇〇です。\n" +
      "【理由】なぜなら△△を意識して行動してきたためです。\n" +
      "【具体例】実際に□□の場面で、◇◇という工夫を行い、☆☆の結果を出しました。\n" +
      "【結論】この経験を活かし、貴社でも◎◎に貢献します。",
    motivation:
      "【結論】私が貴社を志望する理由は、〇〇を実現したいからです。\n" +
      "【理由】△△の経験から、□□という価値観を大切にしているためです。\n" +
      "【具体例】特に貴社の◇◇という事業・強みに強く惹かれました。\n" +
      "【結論】入社後は☆☆の力を活かし、◎◎に挑戦します。",
    report:
      "【結論】本レポートでは〇〇について「△△である」と主張する。\n" +
      "【理由】その根拠として、□□の観点から2点が挙げられる。\n" +
      "【具体例】実際に◇◇のデータ・先行研究を見ると、☆☆の傾向が明らかである。\n" +
      "【結論】以上より、今後は◎◎の取り組みが重要であると結論づける。"
  };

  const textInput = document.getElementById("text-input");
  const countWithSpacesEl = document.getElementById("count-with-spaces");
  const countWithoutSpacesEl = document.getElementById("count-without-spaces");
  const countWithoutNewlinesEl = document.getElementById("count-without-newlines");
  const countLinesEl = document.getElementById("count-lines");
  const countParagraphsEl = document.getElementById("count-paragraphs");
  const countManuscriptEl = document.getElementById("count-manuscript");

  const targetButtons = document.querySelectorAll(".target-btn");
  const customTargetInput = document.getElementById("custom-target-input");
  const customTargetWrapper = customTargetInput ? customTargetInput.closest(".custom-target") : null;
  const targetStatusEl = document.getElementById("target-status");
  const targetHintEl = document.getElementById("target-hint");
  const progressBarContainer = document.getElementById("progress-bar-container");
  const progressFillEl = document.getElementById("progress-fill");

  const prepCheckboxes = document.querySelectorAll(".prep-checkbox");
  const prepBadgeEl = document.getElementById("prep-badge");
  const templateButtons = document.querySelectorAll(".btn-chip[data-template]");

  const copyBtn = document.getElementById("copy-btn");
  const clearBtn = document.getElementById("clear-btn");
  const undoClearBtn = document.getElementById("undo-clear-btn");
  const copyFeedbackEl = document.getElementById("copy-feedback");

  let selectedTarget = 400;
  let feedbackTimerId = null;
  let lastClearedText = "";

  function charLength(str) {
    return Array.from(str).length;
  }

  function saveState() {
    try {
      const checkedSteps = [];
      prepCheckboxes.forEach(function (checkbox) {
        if (checkbox.checked && checkbox.dataset.step) {
          checkedSteps.push(checkbox.dataset.step);
        }
      });
      const payload = {
        text: textInput.value,
        target: selectedTarget,
        checkedSteps: checkedSteps
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (_err) {
      // Ignore storage errors in restricted/private contexts
    }
  }

  function syncTargetUI(isCustom) {
    targetButtons.forEach(function (btn) {
      const isCurrent = !isCustom && Number(btn.dataset.target) === selectedTarget;
      btn.classList.toggle("is-active", isCurrent);
      btn.setAttribute("aria-pressed", String(isCurrent));
    });
    if (customTargetWrapper) {
      customTargetWrapper.classList.toggle("is-active", Boolean(isCustom));
    }
  }

  function restoreState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return;
      }
      const data = JSON.parse(raw);
      if (typeof data.text === "string") {
        textInput.value = data.text;
      }
      if (typeof data.target === "number" && data.target >= 1 && data.target <= 10000) {
        selectedTarget = data.target;
        const matchesPreset = Array.from(targetButtons).some(function (btn) {
          return Number(btn.dataset.target) === selectedTarget;
        });
        if (!matchesPreset && customTargetInput) {
          customTargetInput.value = String(selectedTarget);
          syncTargetUI(true);
        } else {
          syncTargetUI(false);
        }
      }
      if (Array.isArray(data.checkedSteps)) {
        prepCheckboxes.forEach(function (checkbox) {
          checkbox.checked = data.checkedSteps.includes(checkbox.dataset.step);
        });
      }
    } catch (_err) {
      // Ignore malformed storage data
    }
  }

  function updateCountsAndProgress() {
    const rawText = textInput.value;

    const withSpaces = charLength(rawText);
    const withoutSpaces = charLength(rawText.replace(/[ \t\u3000]/g, ""));
    const withoutNewlines = charLength(rawText.replace(/\r?\n|\r/g, ""));

    const lines = rawText === "" ? 0 : rawText.split(/\r?\n|\r/).length;
    const paragraphs = rawText
      .split(/\r?\n|\r/)
      .filter(function (line) {
        return line.trim().length > 0;
      }).length;
    const manuscriptPages = withSpaces === 0 ? "0" : (withSpaces / 400).toFixed(1);

    countWithSpacesEl.textContent = String(withSpaces);
    countWithoutSpacesEl.textContent = String(withoutSpaces);
    countWithoutNewlinesEl.textContent = String(withoutNewlines);
    if (countLinesEl) {
      countLinesEl.textContent = String(lines);
    }
    if (countParagraphsEl) {
      countParagraphsEl.textContent = String(paragraphs);
    }
    if (countManuscriptEl) {
      countManuscriptEl.textContent = manuscriptPages;
    }

    const rawPercent = Math.round((withSpaces / selectedTarget) * 100);
    const clampedWidth = Math.min(100, Math.max(0, rawPercent));

    targetStatusEl.textContent = `${withSpaces} / ${selectedTarget} 文字（${rawPercent}%）`;
    progressFillEl.style.width = `${clampedWidth}%`;
    progressBarContainer.setAttribute("aria-valuenow", String(clampedWidth));

    progressFillEl.classList.remove("is-complete", "is-over");
    targetStatusEl.classList.remove("is-complete", "is-over");
    if (withSpaces > selectedTarget) {
      progressFillEl.classList.add("is-over");
      targetStatusEl.classList.add("is-over");
      targetHintEl.textContent = `目標より ${withSpaces - selectedTarget} 文字オーバーしています（空白・改行込み基準）`;
    } else if (withSpaces === selectedTarget) {
      progressFillEl.classList.add("is-complete");
      targetStatusEl.classList.add("is-complete");
      targetHintEl.textContent = "目標文字数ちょうどです！";
    } else {
      const remaining = selectedTarget - withSpaces;
      targetHintEl.textContent = `あと ${remaining} 文字で目標達成です（空白・改行込み基準）`;
    }
  }

  function updatePrepChecklist() {
    const total = prepCheckboxes.length;
    let checkedCount = 0;

    prepCheckboxes.forEach(function (checkbox) {
      const item = checkbox.closest(".prep-item");
      if (checkbox.checked) {
        checkedCount += 1;
      }
      if (item) {
        item.classList.toggle("is-checked", checkbox.checked);
      }
    });

    if (checkedCount === total) {
      prepBadgeEl.textContent = `${checkedCount} / ${total} 完了！`;
      prepBadgeEl.classList.add("is-complete");
    } else {
      prepBadgeEl.textContent = `${checkedCount} / ${total} 完了`;
      prepBadgeEl.classList.remove("is-complete");
    }
  }

  function showFeedback(message) {
    if (feedbackTimerId !== null) {
      clearTimeout(feedbackTimerId);
    }
    copyFeedbackEl.textContent = message;
    feedbackTimerId = setTimeout(function () {
      copyFeedbackEl.textContent = "";
      feedbackTimerId = null;
    }, 2500);
  }

  function fallbackCopy(text) {
    const temp = document.createElement("textarea");
    temp.value = text;
    temp.setAttribute("readonly", "");
    temp.style.position = "absolute";
    temp.style.left = "-9999px";
    document.body.appendChild(temp);
    temp.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch (_err) {
      ok = false;
    }
    document.body.removeChild(temp);
    return ok;
  }

  async function handleCopy() {
    const text = textInput.value;
    if (!text) {
      showFeedback("コピーする文章が入力されていません。");
      return;
    }

    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        showFeedback("クリップボードにコピーしました！");
        return;
      } catch (_err) {
        // Fallback below if clipboard API is unavailable in local context
      }
    }

    if (fallbackCopy(text)) {
      showFeedback("クリップボードにコピーしました！");
    } else {
      showFeedback("コピーに失敗しました。手動で選択してコピーしてください。");
    }
  }

  function handleClear() {
    if (!textInput.value) {
      showFeedback("入力欄はすでに空です。");
      return;
    }
    lastClearedText = textInput.value;
    textInput.value = "";
    if (undoClearBtn) {
      undoClearBtn.hidden = false;
    }
    updateCountsAndProgress();
    saveState();
    textInput.focus();
    showFeedback("入力内容をクリアしました（「元に戻す」で復元できます）。");
  }

  function handleUndoClear() {
    if (!lastClearedText) {
      return;
    }
    textInput.value = lastClearedText;
    lastClearedText = "";
    if (undoClearBtn) {
      undoClearBtn.hidden = true;
    }
    updateCountsAndProgress();
    saveState();
    textInput.focus();
    showFeedback("クリア前の文章を復元しました。");
  }

  function handleInsertTemplate(templateKey) {
    const templateText = TEMPLATES[templateKey];
    if (!templateText) {
      return;
    }
    const current = textInput.value;
    if (current.trim().length > 0) {
      const ok = window.confirm("現在の入力内容の末尾にPREPテンプレートを追加しますか？");
      if (!ok) {
        return;
      }
      textInput.value = current.replace(/\s+$/, "") + "\n\n" + templateText;
    } else {
      textInput.value = templateText;
    }
    if (undoClearBtn) {
      undoClearBtn.hidden = true;
    }
    updateCountsAndProgress();
    saveState();
    textInput.focus();
    showFeedback("PREPテンプレートを挿入しました。");
  }

  textInput.addEventListener("input", function () {
    if (undoClearBtn && textInput.value.length > 0) {
      undoClearBtn.hidden = true;
    }
    updateCountsAndProgress();
    saveState();
  });

  targetButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      selectedTarget = Number(button.dataset.target);
      if (customTargetInput) {
        customTargetInput.value = "";
      }
      syncTargetUI(false);
      updateCountsAndProgress();
      saveState();
    });
  });

  if (customTargetInput) {
    customTargetInput.addEventListener("input", function () {
      const val = Number(customTargetInput.value);
      if (Number.isFinite(val) && val >= 1 && val <= 10000) {
        selectedTarget = Math.floor(val);
        syncTargetUI(true);
        updateCountsAndProgress();
        saveState();
      }
    });
  }

  prepCheckboxes.forEach(function (checkbox) {
    checkbox.addEventListener("change", function () {
      updatePrepChecklist();
      saveState();
    });
  });

  templateButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      handleInsertTemplate(button.dataset.template);
    });
  });

  copyBtn.addEventListener("click", handleCopy);
  clearBtn.addEventListener("click", handleClear);
  if (undoClearBtn) {
    undoClearBtn.addEventListener("click", handleUndoClear);
  }

  restoreState();
  updateCountsAndProgress();
  updatePrepChecklist();
})();
