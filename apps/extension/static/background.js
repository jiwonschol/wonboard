// Toolbar button. Chrome opens the side panel; browsers without a side panel
// (Safari) open the editor in a tab. Whale uses sidebar_action and loads no background.
if (chrome.sidePanel?.setPanelBehavior) {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(error => console.error(error));
} else {
  chrome.action.onClicked.addListener(() => { chrome.tabs.create({ url: chrome.runtime.getURL("index.html") }); });
}
