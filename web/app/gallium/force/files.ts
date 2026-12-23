export function save(name: string, body: string) {
  const a = document.createElement("a");
  const url = URL.createObjectURL(new Blob([body], { type: "text/csv;charset=utf-8" }));
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
