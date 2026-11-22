import { TranslatorForm } from '@/components/TranslatorForm';

export default function Home() {
  return (
    <main>
      <h1>팔도말싸미</h1>
      <p className="lead">사투리, 무슨 뜻이고 어떤 느낌으로 한 말인지 알려 드려요.</p>
      <TranslatorForm />
    </main>
  );
}
