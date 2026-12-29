import Link from "next/link"
import { Dial } from "./dial"
import { Go, Arrow } from "./ui"
import { view } from "./paths"
import "./home.css"

export default function Home() {
  return (
    <>
      <div className="dark">
        <div className="wrap cover">
          <div className="coverText">
            <div className="tag">01　/　적층 닉시관</div>
            <h1>
              한 가닥씩 굽혀
              <br />열 겹의 숫자로
            </h1>
            <p>
              0.4 mm 철선으로 6과 9를 만들어 겹칩니다. 나머지 숫자를 얹기 전에, 두 선이 어디서 가리고 어떤
              조건에서 빛날지 살펴봅니다.
            </p>
            <div className="actions">
              <Go href="/nixie/">구조 살펴보기</Go>
              <Go href="/nixie/bend/" quiet>
                도안으로 만들기
              </Go>
            </div>
          </div>
          <Dial />
        </div>
      </div>
      <section className="wrap doors" aria-label="다른 두 가지 실험">
        <div>
          <Link className="door" href="/fountain/contact/">
            <div className="doorImage">
              <img src={view("coupon-hero")} alt="두 유리판 사이에 놓인 은빛 합금과 바깥 구리 전극" />
            </div>
            <div className="tag">02　/　액체금속 조명</div>
            <h2>
              유리에 남는 전하
              <Arrow />
            </h2>
            <p>
              갈륨 합금이 유리에서 떨어질 때 빛을 낼 만큼 전하가 남을까요? 새 유리 세 쌍에서 자국과 전하를
              비교하는 시험부터 시작합니다.
            </p>
          </Link>
          <div className="actions">
            <Go quiet href="/fountain/contact/pail/">
              전하 상자로 시작하기
            </Go>
          </div>
        </div>
        <Link className="door" href="/matrix/">
          <div className="doorImage">
            <img src={view("matrix-array")} alt="작은 방전 칸을 조합한 문자 표시판" />
          </div>
          <div className="tag">03　/　가스 디스플레이</div>
          <h2>
            점으로 글자를 그리기
            <Arrow />
          </h2>
          <p>
            한 점씩 켜서 도형과 한글을 표현합니다. 엉뚱한 칸이 켜지는 이유를 행과 열의 전압으로 확인하세요.
          </p>
        </Link>
      </section>
      <div className="dark">
        <div className="wrap begin">
          <div>
            <div className="tag">작업대에서</div>
            <h2>먼저 무엇을 만들까요?</h2>
            <p>
              철선으로 6과 9를 겹치고, 예제 파형에서 전하량을 읽어 봅니다. 집에서 할 수 있는 일과 시험실에
              필요한 장비를 나눠 비용을 계산하세요.
            </p>
          </div>
          <Go href="/build/">제작 순서와 비용</Go>
        </div>
      </div>
    </>
  )
}
