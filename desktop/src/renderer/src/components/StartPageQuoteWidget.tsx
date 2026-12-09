interface Props {
  showQuote: boolean;
  quote: string;
}

export function StartPageQuoteWidget({ showQuote, quote }: Props) {
  if (!showQuote) return null;

  return (
    <article className="sc-card sc-quote">
      <header>
        <span>今日一句</span>
      </header>
      <p>{quote}</p>
    </article>
  );
}
