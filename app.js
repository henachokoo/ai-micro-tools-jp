(function () {
  "use strict";

  const textInput = document.getElementById("text-input");
  const countWithSpacesEl = document.getElementById("count-with-spaces");
  const countWithoutSpacesEl = document.getElementById("count-without-spaces");
  const countWithoutNewlinesEl = document.getElementById("count-without-newlines");

  const targetButtons = document.querySelectorAll(".target-btn");
  const targetStatusEl = document.getElementById("target-status");
  const targetHintEl = document.getElementById("target-hint");
  const progressBarContainer = document.getElementById("progress-bar-container");
  const progressFillEl = document.getElementById("progress-fill");

  const prepCheckboxes = document.querySelectorAll(".prep-checkbox");
  const prepBadgeEl = document.getElementById("prep-badge");

  const copyBtn = document.getElementById("copy-btn");
  const clearBtn = document.getElementById("clear-btn");
  const copyFeedbackEl = document.getElementById("copy-feedback");

  let selectedTarget = 400;
  let feedbackTimerId = null;

  function charLength(str) {
    return Array.from(str).length;
  }

  function updateCountsAndProgress() {
    const rawText = textInput.value;

    const withSpaces = charLength(rawText);
    const withoutSpaces = charLength(rawText.replace(/[ \t\u3000]/g, ""));
    const withoutNewlines = charLength(rawText.replace(/\r?\n|\r/g, ""));

    countWithSpacesEl.textContent = String(withSpaces);
    countWithoutSpacesEl.textContent = String(withoutSpaces);
    countWithoutNewlinesEl.textContent = String(withoutNewlines);

    const rawPercent = Math.round((withSpaces / selectedTarget) * 100);
    const clampedWidth = Math.min(100, Math.max(0, rawPercent));

    targetStatusEl.textContent = `${withSpaces} / ${selectedTarget} 文字（${rawPercent}%）`;
    progressFillEl.style.width = `${clampedWidth}%`;
    progressBarContainer.setAttribute("aria-valuenow", String(clampedWidth));

    progressFillEl.classList.remove("is-complete", "is-over");
    if (withSpaces > selectedTarget) {
      progressFillEl.classList.add("is-over");
      targetHintEl.textContent = `目標より ${withSpaces - selectedTarget} 文字オーバーしています（空白・改行込み基準）`;
    } else if (withSpaces === selectedTarget) {
      progressFillEl.classList.add("is-complete");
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
      if (checkbox.checked) {
        checkedCount += 1;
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
    textInput.value = "";
    updateCountsAndProgress();
    textInput.focus();
    showFeedback("入力内容をクリアしました。");
  }

  textInput.addEventListener("input", updateCountsAndProgress);

  targetButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      selectedTarget = Number(button.dataset.target);
      targetButtons.forEach(function (btn) {
        const isCurrent = btn === button;
        btn.classList.toggle("is-active", isCurrent);
        btn.setAttribute("aria-pressed", String(isCurrent));
      });
      updateCountsAndProgress();
    });
  });

  prepCheckboxes.forEach(function (checkbox) {
    checkbox.addEventListener("change", updatePrepChecklist);
  });

  copyBtn.addEventListener("click", handleCopy);
  clearBtn.addEventListener("click", handleClear);

  updateCountsAndProgress();
  updatePrepChecklist();
})();
