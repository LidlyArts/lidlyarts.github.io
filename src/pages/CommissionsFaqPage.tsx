import type { PageId } from '../types';

export function CommissionsFaqPage({
  isActive,
  onNavigate,
}: {
  isActive: boolean;
  onNavigate: (page: PageId) => void;
}) {
  return (
    <div className={`page${isActive ? ' active' : ''}`} id="page-commissions-faq">
      <button
        type="button"
        className="archive-back-link"
        onClick={() => onNavigate('commissions')}
      >
        &larr; Back to Commissions
      </button>
      <h1 className="hero-title" style={{ fontSize: 52 }}>
        FAQ
      </h1>
      <p className="tagline">Answers to what I get asked the most.</p>
      <div className="faq-list">
        <div className="faq-card">
          <p className="faq-q">
            What if I want to commission a drawing in one of your styles not currently listed?
          </p>
          <p className="faq-a">
            Ask me about it in DMs and we can discuss possibilities and pricing etc. I will most likely not agree to drawing in my more realistic style at the moment, though, since they take too much time.
          </p>
        </div>
        <div className="faq-card">
          <p className="faq-q">Are prices negotiable?</p>
          <p className="faq-a">
            To a certain extent, yes. I understand that these prices are unaffordable to people from third world countries, so I am always willing to discuss possible discounts in those cases. I will however <strong>NOT</strong> be doing free commissions! Those are called art requests, and you can drop those on my StrawPage.
          </p>
        </div>
        <div className="faq-card">
          <p className="faq-q">Are there things you will not draw?</p>
          <p className="faq-a">
            I try to know my limits, both for my own sake and that of customers. I might turn down complex perspectives or very complicated backgrounds that I cannot currently draw (well). I also do not draw NSFW content, political themes/dogwhistles, furries/animals, or excessive blood &amp; violence (gore). Things that somewhat touch on online political culture are usually okay, such as a character wearing a &quot;nothing ever happens shirt&quot; or doing the Soyjak pointing pose. But I will not draw Mymy holding hands with Chudjak.
          </p>
        </div>
        <div className="faq-card">
          <p className="faq-q">How long will it take?</p>
          <p className="faq-a">
            It depends on the style and complexity, but I will always give you an estimation beforehand and will let you know when there&apos;s a delay.
          </p>
        </div>
        <div className="faq-card">
          <p className="faq-q">How does payment work?</p>
          <p className="faq-a">
            I accept both half up front &amp; half after, and full up front payment. For privacy reasons, I prefer being paid through ko-fi. If your country doesn&apos;t support that platform, we can discuss other ways of sending me the money.
          </p>
        </div>
        <div className="faq-card">
          <p className="faq-q">
            How much do you charge extra for accessories such as phones or guns or such?
          </p>
          <p className="faq-a">
            I usually count them as part of the background and will price them according to their complexity. Usually I will count them as part of a &quot;simple background&quot;.
          </p>
        </div>
        <div className="faq-card">
          <p className="faq-q">Where do I message you about commissions?</p>
          <p className="faq-a">
            Preferably Twitter DMs, but Discord is also okay. Do know that I might remove you as a friend post-commission, please don&apos;t take that personally. I just use Discord DMs mostly for friends and have it open all the time, so I am very selective about who I open my DMs for outside of business/mod stuff.
          </p>
        </div>
      </div>
    </div>
  );
}
