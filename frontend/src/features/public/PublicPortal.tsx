import { useState } from 'react';
import type { Catalog, LoanProduct } from '@/types';
import { AboutSection } from './AboutSection';
import { ApplySection } from './ApplySection';
import { ArticleModal } from './ArticleModal';
import type { BlogArticle } from './articles';
import { BlogSection } from './BlogSection';
import { defaultAmount } from './defaultAmount';
import { HeroSection } from './HeroSection';
import { PortalFooter } from './PortalFooter';
import { PortalHeader, type PortalHeaderProps } from './PortalHeader';
import { RateCards } from './RateCards';
import { ServicesSection } from './ServicesSection';

interface PublicPortalProps extends PortalHeaderProps {
  catalog: Catalog;
}

export function PublicPortal({ catalog, ...header }: PublicPortalProps) {
  const [productId, setProductId] = useState(catalog.products[0]?.id ?? 0);
  const [amount, setAmount] = useState('50000');
  const [article, setArticle] = useState<BlogArticle | null>(null);

  const selectRateCard = (product: LoanProduct) => {
    setProductId(product.id);
    setAmount(String(defaultAmount(product)));
    document.getElementById('apply')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <PortalHeader {...header} />
      <HeroSection catalog={catalog} />
      <main className="flex-1">
        <AboutSection />
        <ServicesSection />
        <RateCards products={catalog.products} onSelect={selectRateCard} />
        <BlogSection onOpen={setArticle} />
        <ApplySection
          user={header.user}
          catalog={catalog}
          product={catalog.products.find((p) => p.id === productId)}
          amount={amount}
          onProductChange={setProductId}
          onAmountChange={setAmount}
          onOpenAuth={header.onOpenAuth}
          onOpenWorkspace={header.onOpenWorkspace}
        />
      </main>
      <PortalFooter />
      {article && <ArticleModal article={article} onClose={() => setArticle(null)} />}
    </div>
  );
}
