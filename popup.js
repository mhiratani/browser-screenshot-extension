// 設定を読み込む
async function loadSettings() {
  const result = await chrome.storage.sync.get(['folderName', 'screenshotAction', 'saveAsDialog']);
  const folderName = result.folderName || 'screenshots';
  const action = result.screenshotAction || 'save';
  const saveAsDialog = result.saveAsDialog || false;
  
  document.getElementById('folder-name').value = folderName;
  document.getElementById('save-as-dialog').checked = saveAsDialog;
  
  // フォルダ設定の表示/非表示を更新
  updateFolderSettingsVisibility(saveAsDialog);
  
  // 保存設定セクション全体の表示/非表示を更新
  updateSaveSettingsSectionVisibility(action);
  
  // トグルボタンの状態を復元
  document.querySelectorAll('.toggle-btn').forEach(btn => {
    if (btn.dataset.action === action) {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  });
}

// 設定を保存する
async function saveSettings() {
  const folderName = document.getElementById('folder-name').value.trim() || 'screenshots';
  const saveAsDialog = document.getElementById('save-as-dialog').checked;
  await chrome.storage.sync.set({ folderName, saveAsDialog });
  showStatus('保存先設定を保存しました', 'success');
}

// スクリーンショットアクションを設定
async function setScreenshotAction(action) {
  await chrome.storage.sync.set({ screenshotAction: action });
  
  // ボタンの状態を更新
  document.querySelectorAll('.toggle-btn').forEach(btn => {
    if (btn.dataset.action === action) {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  });
  
  // 保存設定セクション全体の表示/非表示を更新
  updateSaveSettingsSectionVisibility(action);
}

// ステータスメッセージを表示
function showStatus(message, type = 'info') {
  const statusDiv = document.getElementById('status');
  statusDiv.textContent = message;
  statusDiv.className = `status ${type}`;
  
  if (type === 'success' || type === 'info') {
    setTimeout(() => {
      statusDiv.textContent = '';
      statusDiv.className = 'status';
    }, 3000);
  }
}

// スクリーンショットを取得
async function captureScreenshot() {
  try {
    showStatus('スクリーンショットを取得中...', 'info');
    
    // 現在のタブを取得
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    
    if (!tab) {
      showStatus('エラー: アクティブなタブが見つかりません', 'error');
      return;
    }
    
    // background.jsにメッセージを送信してスクリーンショットを取得
    const response = await chrome.runtime.sendMessage({
      action: 'captureScreenshot',
      tabId: tab.id
    });
    
    if (!response.success) {
      showStatus(`エラー: ${response.error}`, 'error');
      return;
    }
    
    // Base64データをData URLに変換
    const dataUrl = 'data:image/png;base64,' + response.data;
    
    // アクション設定を取得
    const storageResult = await chrome.storage.sync.get(['folderName', 'screenshotAction', 'saveAsDialog']);
    const action = storageResult.screenshotAction || 'save';
    
    if (action === 'copy') {
      // クリップボードにコピー
      await copyToClipboard(dataUrl);
      showStatus('スクリーンショットをクリップボードにコピーしました！', 'success');
    } else {
      // ファイルとして保存
      const folderName = storageResult.folderName || 'screenshots';
      const saveAsDialog = storageResult.saveAsDialog || false;
      
      // ファイル名を生成（日時ベース）
      const now = new Date();
      const timestamp = now.toISOString().replace(/[:.]/g, '-').slice(0, -5);
      const filename = `${folderName}/screenshot_${timestamp}.png`;
      
      // ダウンロード
      await chrome.downloads.download({
        url: dataUrl,
        filename: filename,
        saveAs: saveAsDialog
      });
      
      showStatus('スクリーンショットを保存しました！', 'success');
    }
  } catch (error) {
    console.error('Screenshot error:', error);
    showStatus(`エラー: ${error.message}`, 'error');
  }
}

// クリップボードにコピー
async function copyToClipboard(dataUrl) {
  try {
    // Data URLをBlobに変換
    const response = await fetch(dataUrl);
    const blob = await response.blob();
    
    // クリップボードに書き込み
    await navigator.clipboard.write([
      new ClipboardItem({
        'image/png': blob
      })
    ]);
  } catch (error) {
    throw new Error('クリップボードへのコピーに失敗しました: ' + error.message);
  }
}


// 保存設定セクション全体の表示/非表示を更新
function updateSaveSettingsSectionVisibility(action) {
  const saveSettingsSection = document.getElementById('save-settings-section');
  if (action === 'save') {
    saveSettingsSection.style.display = 'block';
  } else {
    saveSettingsSection.style.display = 'none';
  }
}

// フォルダ設定の表示/非表示を更新
function updateFolderSettingsVisibility(saveAsDialog) {
  const folderSettings = document.getElementById('folder-settings');
  if (saveAsDialog) {
    folderSettings.style.display = 'none';
  } else {
    folderSettings.style.display = 'block';
  }
}

// チェックボックスの変更を処理
function handleSaveAsDialogChange() {
  const saveAsDialog = document.getElementById('save-as-dialog').checked;
  updateFolderSettingsVisibility(saveAsDialog);
}

// イベントリスナーを設定
document.addEventListener('DOMContentLoaded', () => {
  loadSettings();
  
  document.getElementById('save-settings').addEventListener('click', saveSettings);
  document.getElementById('capture-screenshot').addEventListener('click', captureScreenshot);
  document.getElementById('save-as-dialog').addEventListener('change', handleSaveAsDialogChange);
  
  // トグルボタンのイベントリスナー
  document.querySelectorAll('.toggle-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const action = btn.dataset.action;
      setScreenshotAction(action);
    });
  });
});
