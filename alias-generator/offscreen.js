chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type !== "copy") return;
  const field = document.getElementById("text");
  field.value = message.text;
  field.select();
  sendResponse(document.execCommand("copy"));
  field.value = "";
});
