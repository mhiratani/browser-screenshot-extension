// メッセージリスナー
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'captureScreenshot') {
    captureFullPageScreenshot(request.tabId)
      .then(result => sendResponse({ success: true, data: result }))
      .catch(error => sendResponse({ success: false, error: error.message }));
    return true; // 非同期レスポンスを示す
  }
});

// フルページスクリーンショットを取得
async function captureFullPageScreenshot(tabId) {
  let debuggeeId = null;
  
  try {
    // デバッガーをアタッチ
    debuggeeId = { tabId: tabId };
    await chrome.debugger.attach(debuggeeId, '1.3');
    
    // Page.captureScreenshotコマンドを実行（フルサイズ）
    const result = await chrome.debugger.sendCommand(debuggeeId, 'Page.captureScreenshot', {
      format: 'png',
      captureBeyondViewport: true
    });
    
    // デバッガーをデタッチ
    await chrome.debugger.detach(debuggeeId);
    
    if (!result || !result.data) {
      throw new Error('スクリーンショットデータが取得できませんでした');
    }
    
    return result.data;
  } catch (error) {
    // エラー時にデバッガーをデタッチ
    if (debuggeeId) {
      try {
        await chrome.debugger.detach(debuggeeId);
      } catch (e) {
        console.error('Debugger detach error:', e);
      }
    }
    throw error;
  }
}
