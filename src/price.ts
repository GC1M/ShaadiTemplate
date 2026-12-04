// The visitor's time zone decides the currency of our prices: rupees in India and its neighbours (Pakistan, Nepal,
// Bangladesh, Sri Lanka, Bhutan, Maldives), dollars elsewhere. public/made-for-you.html uses the same list, and the
// worker's emails go by the same countries (richMail in worker/src/index.ts).
// While developing, ?tz=Asia/Kolkata on any link (kept in localStorage.tz until another ?tz=) stands in for this
// computer's zone, to try both prices. Production ignores both.
const devZone = () => {
  try {
    if (!import.meta.env.DEV) return null
    const asked = new URLSearchParams(location.search).get('tz')
    if (asked) localStorage.setItem('tz', asked)
    return localStorage.getItem('tz')
  } catch {
    return null
  }
}
export const TZ = devZone() || (Intl.DateTimeFormat().resolvedOptions().timeZone ?? '')
export const RUPEES = /^(Asia\/(Kolkata|Calcutta|Karachi|Kathmandu|Katmandu|Dhaka|Dacca|Colombo|Thimphu|Thimbu)|Indian\/Maldives)$/.test(TZ)
export const price = (inr: string, usd: string) => (RUPEES ? inr : usd)
