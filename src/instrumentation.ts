// Au démarrage du serveur : planificateur du rappel quotidien des jeux du jour (D57). Il vérifie toutes les
// NOTIF.VERIFICATION_MS s'il est l'heure de prévenir ; chaque joueur ne reçoit qu'un rappel par jour.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const g = globalThis as unknown as { __planificateur?: ReturnType<typeof setInterval> };
  if (g.__planificateur) return;
  const { NOTIF } = await import("./config/constants");
  const { rappelQuotidien } = await import("./lib/notifications");
  const tour = () => rappelQuotidien().catch((e) => console.error("rappel quotidien", e));
  g.__planificateur = setInterval(tour, NOTIF.VERIFICATION_MS);
  setTimeout(tour, 30_000);
}
