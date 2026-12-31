/**
 * `npm run expire:contributions` deletes the contributed answers kept longer
 * than promised (#11) with the owner's access token. It first shows how many
 * there are, and deletes only after that number is typed.
 * With FIRESTORE_EMULATOR_HOST it works on the emulator instead.
 */
import { CONTRIBUTION_YEARS } from "../../src/config.ts";
import { deleteExpired, findExpired } from "./expired.ts";
import { ask, ownerStore } from "./owner.ts";

try {
  const store = await ownerStore();
  const expired = await findExpired(fetch, store, Date.now());
  if (expired.length === 0) {
    console.log(`受け取ってから ${CONTRIBUTION_YEARS} 年を過ぎた回答はありません。`);
  } else {
    const days = expired.map(({ receivedAt }) => receivedAt.slice(0, 10)).sort();
    console.log(`受け取ってから ${CONTRIBUTION_YEARS} 年を過ぎた回答が ${expired.length} 人分あります（受け取った日は ${days[0]} から ${days.at(-1)}、UTC）。`);
    console.log(`保存先（${store.projectId}）から消します。元に戻せません。`);
    const answer = await ask(`消すときは ${expired.length} と入力してください（ほかの入力では消しません）: `);
    if (answer === String(expired.length)) console.log(`${await deleteExpired(fetch, store, expired)} 人分を消しました。`);
    else console.log("消さずに終わりました。");
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
