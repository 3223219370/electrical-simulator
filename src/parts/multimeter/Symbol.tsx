/** 元件库的小图只保留可辨识的红色护套、液晶、旋钮与四个插孔。 */
export function MultimeterSymbol() {
  return <svg viewBox="0 0 64 44" fill="none">
    <rect x="17" y="2" width="30" height="40" rx="5" fill="#33383a" stroke="#b63c35" strokeWidth="3" />
    <rect x="21" y="6" width="22" height="8" rx="1" fill="#c7d0ac" stroke="none" />
    <circle cx="32" cy="25" r="7" stroke="#dedbc7" /><path d="m32 25-3-5" stroke="#ebba58" />
    {[22, 29, 36, 43].map((x, i) => <circle key={x} cx={x} cy="36" r="1.6" stroke={i === 2 ? '#ddd' : '#e26356'} />)}
  </svg>;
}
