/* Phones only, once per visit, like the opening film on the home page. Add ?welcome to the address to see it again. */
(() => {
  const root = document.documentElement;
  const again = new URLSearchParams(location.search).has("welcome");
  let seen = false;
  try { seen = !!sessionStorage.getItem("pkog-ebooks-welcome"); } catch (e) {}
  if (!matchMedia("(max-width: 900px)").matches || matchMedia("(prefers-reduced-motion: reduce)").matches || (seen && !again)) return;
  try { sessionStorage.setItem("pkog-ebooks-welcome", "1"); } catch (e) {}

  const box = document.getElementById("welcome");
  box.querySelectorAll("[data-type]").forEach((line) => {
    let i = 0;
    line.innerHTML = [...line.textContent].map((c) => `<i style="--i:${i++}">${c}</i>`).join("");
  });
  root.classList.add("is-welcoming");

  let leaving = false;
  const reveal = () => {
    if (leaving) return;
    leaving = true;
    root.classList.add("is-revealing");
    setTimeout(() => { root.classList.remove("is-welcoming", "is-revealing"); box.remove(); }, 1600);
  };
  box.addEventListener("click", reveal);
  setTimeout(reveal, 5200);
})();
