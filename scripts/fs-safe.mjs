// 파일 지우기·쓰기를 윈도우에서 덜 깨지게 하는 작은 도구.
// ① 파일 지우기를 노드 rmSync 대신 unlinkSync로 한다(2026-12-14 bug-20261214-2).
//    이 PC 노드 24.7.0에서 rmSync에 한글이 든 경로를 주면 오류도 없이 프로세스가 통째로 죽는다(종료 0xC0000409, 실측).
//    rmSync가 C++(std::filesystem)로 바뀐 뒤 생긴 노드 쪽 문제로 보인다(nodejs/node#56049). unlinkSync·rmdirSync·비동기 rm은 멀쩡하다.
//    폴더째 지우는 rmSync(recursive)는 이름이 영문인 임시 폴더에만 쓴다(안에 한글 파일이 있어도 괜찮음, 폴더 이름 자체가 한글이면 죽음).
// ② 다른 프로그램(자동 올리기의 git 등)이 잠깐 파일을 잡고 있으면 쓰기가 UNKNOWN·EBUSY로 실패한다 → 짧게 몇 번 다시 쓴다(bug-20261212-7).
import {unlinkSync, writeFileSync} from 'node:fs';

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

// 윈도우에서 다른 프로그램이 잠깐 잡고 있을 때 나는 오류들(잠깐 기다리면 풀린다)
const TRANSIENT_WRITE_CODES = new Set(['UNKNOWN', 'EBUSY', 'EPERM', 'EACCES']);
const sleepSync = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

/** 글 파일을 쓴다. 잠김 오류면 waitMs×회차만큼 쉬고 다시(기본 6번, 모두 합쳐 약 2초). 쓴 회차를 돌려준다. 다른 오류·마지막 실패는 던진다. */
export function writeFileRetrySync(path, data, {tries = 6, waitMs = 150, write = writeFileSync, sleep = sleepSync} = {}) {
  for (let i = 1; ; i += 1) {
    try {
      write(path, data, 'utf8');
      return i;
    } catch (e) {
      if (!TRANSIENT_WRITE_CODES.has(e?.code) || i >= tries) throw e;
      sleep(waitMs * i);
    }
  }
}
