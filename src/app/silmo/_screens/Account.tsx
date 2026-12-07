"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useUser, login, logout, request, deleteAccount, linkAbrody, unlinkAbrody } from "../_lib/auth";
import { readPolicies, latestPolicies, consentFor, type Policies } from "../_lib/policies";
import { syncRecords } from "../_lib/sync";
import { Button, Chips, ErrorNotice, Field, Heading, Page, Row, Sheet, Skeleton, url, styles as s } from "../_components/UI";

function Password({ value, onChange, label = "비밀번호" }: { value: string; onChange: (v: string) => void; label?: string }) {
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <Field label={label} value={value} onChange={onChange} type={visible ? "text" : "password"} autoComplete="current-password" />
      <button type="button" className={s.paraTool} style={{ float: "right", marginTop: -8, marginBottom: 12 }} onClick={() => setVisible(!visible)}>
        {visible ? "비밀번호 숨기기" : "비밀번호 보기"}
      </button>
      <div style={{ clear: "both" }} />
    </div>
  );
}
function Check({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: string }) {
  return <label className={s.check}><input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} /><span>{children}</span></label>;
}

export default function Account() {
  const user = useUser();
  const [mode, setMode] = useState("로그인");
  const [provider, setProvider] = useState("실모");
  const [identifier, setIdentifier] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [token, setToken] = useState("");
  const [checked, setChecked] = useState("");
  const [agree, setAgree] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [age, setAge] = useState(false);
  const [linkConsent, setLinkConsent] = useState(false);
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [action, setAction] = useState("");
  const [policies, setPolicies] = useState<Policies>();
  const [offline, setOffline] = useState(false);
  useEffect(() => { void readPolicies().then((p) => { setPolicies(p.policies); setOffline(p.offline); }).catch(setError); }, []);
  const run = async (fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setError(undefined);
    try { await fn(); } catch (e) { setError(e); } finally { setBusy(false); }
  };
  const fresh = async () => {
    const p = await latestPolicies();
    setPolicies(p);
    setOffline(false);
    if (policies && (p.terms.version !== policies.terms.version || p.privacy.version !== policies.privacy.version)) {
      setAgree(false);
      setPrivacy(false);
      throw new Error("이용 안내가 업데이트되었습니다. 내용을 확인하고 다시 동의해 주세요.");
    }
    return consentFor(p);
  };
  const submit = () => run(async () => {
    if (mode === "가입하기") {
      if (checked !== username.trim()) throw new Error("아이디 중복 확인을 해 주세요.");
      if (!agree || !privacy || !age) throw new Error("필수 동의 항목을 확인해 주세요.");
      const consent = await fresh();
      await request("/v1/auth/register", { username: username.trim(), email, password, consent });
      setMode("이메일 인증");
      setMessage("메일에 담긴 인증 코드를 입력해 주세요.");
    } else if (mode === "이메일 인증") {
      await request("/v1/auth/verify", { token: token.trim() });
      setMode("로그인");
      setMessage("이메일 인증을 마쳤어요. 로그인해 주세요.");
    } else if (mode === "비밀번호 찾기") {
      await request("/v1/auth/forgot", { email });
      setMode("비밀번호 재설정");
      setMessage("메일을 확인하고 복구 코드를 입력해 주세요.");
    } else if (mode === "비밀번호 재설정") {
      await request("/v1/auth/reset", { token: token.trim(), password });
      setMode("로그인");
      setMessage("비밀번호를 변경했어요.");
    } else {
      if (!agree || !privacy || !age) throw new Error("필수 동의 항목을 확인해 주세요.");
      if (provider === "어브로디" && !linkConsent) throw new Error("계정 연결 로그인에 동의해 주세요.");
      await login(identifier, password, await fresh(), provider === "어브로디");
      setPassword("");
    }
  });
  if (user)
    return (
      <Page>
        <Heading>{user.username || "나의 계정"}</Heading>
        <p className={s.lead} style={{ marginBottom: 24 }}>{user.email}</p>
        <Row title="학습 기록 동기화" subtitle="이 계정의 기록을 이 브라우저와 맞춥니다" onClick={() => void run(async () => { await syncRecords(); setMessage("학습 기록을 맞췄어요."); })} />
        <Row title="이 브라우저의 게스트 기록 가져오기" subtitle="확인 후 현재 계정에 합칩니다" onClick={() => setAction("기록 가져오기")} />
        <Row title={user.linked ? "어브로디 연결 해제" : "어브로디 계정 연결"} subtitle={user.linked ? "연결된 계정으로도 로그인할 수 있어요" : "원할 때만 연결할 수 있어요"}
          onClick={() => { setIdentifier(""); setPassword(""); setLinkConsent(false); setAction(user.linked ? "연결 해제" : "계정 연결"); }} />
        <Row title="로그아웃" onClick={() => void run(logout)} />
        <Row title="실모 계정 삭제" onClick={() => { setPassword(""); setAction("계정 삭제"); }} />
        <p className={`${s.muted} ${s.tiny}`} style={{ marginTop: 12 }}>웹에서는 보안을 위해 창을 닫거나 새로고침하면 다시 로그인해야 합니다.</p>
        {busy && <Skeleton lines={2} />}
        {!!error && <ErrorNotice error={error} />}
        {message && <p className={s.note} role="status">{message}</p>}
        <Sheet title={action} open={!!action} onClose={() => setAction("")}>
          {action === "기록 가져오기" ? (
            <p className={s.p}>게스트로 남긴 학습 기록을 현재 실모 계정에 합칩니다. 같은 항목은 최근 수정 기록을 기준으로 남깁니다.</p>
          ) : (
            <>
              {action === "계정 연결" && (
                <>
                  <Field label="어브로디 아이디 또는 이메일" value={identifier} onChange={setIdentifier} autoComplete="username" />
                  <Check checked={linkConsent} onChange={setLinkConsent}>어브로디 계정 확인과 연결에 동의합니다.</Check>
                </>
              )}
              <Password value={password} onChange={setPassword} />
              <p className={`${s.muted} ${s.small}`}>
                {action === "계정 삭제" ? "실모 계정과 서버 학습 기록을 삭제합니다. 어브로디 계정과 게스트 기록은 유지됩니다."
                  : action === "연결 해제" ? "실모 비밀번호를 확인합니다. 연결 해제 후 다시 로그인해 주세요."
                  : "어브로디 비밀번호로 본인 확인합니다. 두 서비스의 기록과 비밀번호는 합쳐지지 않습니다."}
              </p>
            </>
          )}
          {!!error && <ErrorNotice error={error} />}
          <Button block disabled={busy || (action === "계정 연결" && !linkConsent)} onClick={() => void run(async () => {
            if (action === "기록 가져오기") { await syncRecords(true); setMessage("게스트 기록을 가져왔어요."); }
            else if (action === "계정 연결") await linkAbrody(identifier, password);
            else if (action === "연결 해제") await unlinkAbrody(password);
            else if (action === "계정 삭제") await deleteAccount(password);
            setAction("");
            setPassword("");
          })}>확인</Button>
        </Sheet>
      </Page>
    );
  return (
    <Page reader>
      <Heading>{mode}</Heading>
      <p className={s.lead} style={{ marginBottom: 16 }}>로그인 없이도 모든 교과서와 문제를 이용할 수 있어요.</p>
      {mode === "로그인" && (
        <>
          <Chips items={["실모", "어브로디"]} value={provider} onChange={setProvider} label="로그인 방식" />
          {provider === "어브로디" && <p className={`${s.muted} ${s.small}`}>실모 계정에서 먼저 연결한 어브로디 계정으로 로그인할 수 있어요.</p>}
        </>
      )}
      <form style={{ marginTop: 20 }} onSubmit={(e) => { e.preventDefault(); void submit(); }}>
        {mode === "가입하기" && (
          <>
            <Field label="아이디 · 영문, 숫자, 밑줄 4~32자" value={username} onChange={(v) => { setUsername(v); setChecked(""); }} autoComplete="username" />
            <Button secondary disabled={busy || !username.trim()} onClick={() => void run(async () => {
              const result = await request<{ available: boolean }>("/v1/auth/check-username", { username: username.trim() });
              if (!result.available) throw new Error("이미 사용 중인 아이디예요.");
              setChecked(username.trim());
              setMessage("사용할 수 있는 아이디예요.");
            })}>{checked === username.trim() && checked ? "사용할 수 있어요" : "중복 확인"}</Button>
          </>
        )}
        {mode === "로그인" && <Field label="아이디 또는 이메일" value={identifier} onChange={setIdentifier} autoComplete="username" />}
        {["가입하기", "비밀번호 찾기", "이메일 인증"].includes(mode) && <Field label="이메일" type="email" value={email} onChange={setEmail} autoComplete="email" />}
        {["이메일 인증", "비밀번호 재설정"].includes(mode) && <Field label="메일로 받은 코드" value={token} onChange={setToken} autoComplete="one-time-code" />}
        {["로그인", "가입하기", "비밀번호 재설정"].includes(mode) && <Password value={password} onChange={setPassword} />}
        {mode === "가입하기" && <p className={`${s.muted} ${s.tiny}`}>비밀번호는 12자 이상으로 정해 주세요.</p>}
        {["로그인", "가입하기"].includes(mode) && (
          <div style={{ margin: "16px 0" }}>
            <div style={{ display: "flex", gap: 20, marginBottom: 8 }}>
              <Link className={`${s.muted} ${s.small}`} href={url("policy", { kind: "terms" })}>이용약관</Link>
              <Link className={`${s.muted} ${s.small}`} href={url("policy", { kind: "privacy" })}>개인정보 안내</Link>
            </div>
            <Check checked={agree} onChange={setAgree}>이용약관에 동의합니다.</Check>
            <Check checked={privacy} onChange={setPrivacy}>회원 식별·인증과 기록 동기화를 위한 개인정보 수집·이용에 동의합니다.</Check>
            <Check checked={age} onChange={setAge}>만 14세 이상입니다.</Check>
            {provider === "어브로디" && mode === "로그인" && <Check checked={linkConsent} onChange={setLinkConsent}>연결한 어브로디 계정으로 로그인합니다.</Check>}
            {offline && <p className={`${s.muted} ${s.tiny}`}>저장된 이용 안내입니다. 로그인할 때 최신 내용을 확인합니다.</p>}
          </div>
        )}
        {!!error && <ErrorNotice error={error} />}
        {message && <p className={`${s.muted} ${s.small}`} role="status">{message}</p>}
        {busy ? <Skeleton lines={2} /> : (
          <Button block type="submit">
            {mode === "가입하기" ? "가입하고 인증 메일 받기" : mode === "이메일 인증" ? "인증 완료" : mode === "비밀번호 찾기" ? "복구 메일 받기" : mode === "비밀번호 재설정" ? "비밀번호 변경" : "로그인"}
          </Button>
        )}
      </form>
      <div style={{ display: "grid", gap: 2, marginTop: 16 }}>
        {mode === "이메일 인증" && (
          <Button block secondary disabled={busy} onClick={() => void run(async () => {
            await request("/v1/auth/resend", { email });
            setMessage("인증이 필요한 계정이면 메일을 보냈어요.");
          })}>인증 메일 다시 받기</Button>
        )}
        <Button block secondary onClick={() => { setMode(mode === "로그인" ? "가입하기" : "로그인"); setError(undefined); setMessage(""); }}>
          {mode === "로그인" ? "새 계정 만들기" : "로그인으로 돌아가기"}
        </Button>
        {mode === "로그인" && <Button block secondary onClick={() => { setMode("비밀번호 찾기"); setError(undefined); }}>비밀번호를 잊었어요</Button>}
      </div>
    </Page>
  );
}
