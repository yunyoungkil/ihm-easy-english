// 파일 지우기를 노드 rmSync 대신 unlinkSync로 한다(2026-12-14 bug-20261214-2).
// 이 PC 노드 24.7.0에서 rmSync에 한글이 든 경로를 주면 오류도 없이 프로세스가 통째로 죽는다(종료 0xC0000409, 실측).
// rmSync가 C++(std::filesystem)로 바뀐 뒤 생긴 노드 쪽 문제로 보인다(nodejs/node#56049). unlinkSync·rmdirSync·비동기 rm은 멀쩡하다.
// 폴더째 지우는 rmSync(recursive)는 이름이 영문인 임시 폴더에만 쓴다(안에 한글 파일이 있어도 괜찮음, 폴더 이름 자체가 한글이면 죽음).
import {unlinkSync} from 'node:fs';

/** 파일 하나를 지운다. 없으면 조용히 false, 지웠으면 true. 다른 오류(잠김 등)는 그대로 던진다. */
export function removeFileSync(path) {
  try {
    unlinkSync(path);
    return true;
  } catch (e) {
    if (e?.code === 'ENOENT') return false;
    throw e;
  }
}
