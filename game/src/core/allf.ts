/* 全女版（她 12-17）：設定裡打開就是 20 位都是女生、CP 照舊；預設關＝大家玩的全男版。
   index.html 一開頭讀設定放進 globalThis.__FEM；字串換版在 allf/plugin.ts 打包時處理。 */
export const FEM: boolean = (globalThis as { __FEM?: boolean }).__FEM === true;
