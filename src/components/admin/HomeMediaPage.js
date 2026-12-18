import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import ImageSlot from './ImageSlot';
import { fetchHomeImages } from '../../lib/actions/mediaActions';
import { fetchCollections } from '../../lib/actions/collectionActions';
import { HOME_COLLECTION_COUNT, placeholderFor } from '../../lib/content/homeData';
import { mediaUrl } from '../../lib/images/media';
import heroJpg from '../../assets/hero.jpg';
import heroWebp from '../../assets/hero.webp';
import loginFond from '../../assets/login-fond.webp';
import { authority } from '../../lib/auth/oidc';

const HomeMediaPage = () => {
  const dispatch = useDispatch();
  const media = useSelector((s) => s.media);
  const collections = useSelector((s) => s.collection);

  useEffect(() => {
    dispatch(fetchHomeImages());
    dispatch(fetchCollections());
  }, [dispatch]);

  const hero = media.homeImages.hero;
  const featured = media.homeImages.featured;
  const showcaseName = useSelector((s) => s.collection?.items?.find((c) => c.isShowcase)?.name);
  const login = media.homeImages.login;
  const homeCollections = collections.items.slice(0, HOME_COLLECTION_COUNT);

  return (
    <section className="apage apage--wide">
      <header className="apage__head">
        <div>
          <h1 className="apage__title">Page d’accueil</h1>
          <p className="apage__sub">
            Changez, recadrez et zoomez les images de l’accueil. L’éditeur affiche la vraie page d’accueil sur ordinateur
            et sur téléphone : rien n’est publié tant que vous n’avez pas cliqué sur « Enregistrer ».
          </p>
        </div>
        <a href="/" target="_blank" rel="noreferrer" className="abtn abtn--ghost">Voir l’accueil ↗</a>
      </header>

      {(media.error || collections.error) && (
        <div className="alert alert--error" role="alert">❌ {media.error || collections.error}</div>
      )}

      <h2 className="asection">Bandeau principal</h2>
      <div className="slots slots--one">
        <ImageSlot
          slot={{ type: 'home', key: 'hero' }}
          title="Image du hero"
          hint="Format paysage, idéalement 2400 px de large. Le texte s’affiche sur la gauche : gardez le sujet à droite."
          variant="hero"
          isCustom={Boolean(hero?.imagePath)}
          currentSrc={mediaUrl(hero?.imagePath)}
          currentAlt={hero?.altText}
          currentFraming={hero?.framing}
          defaultSrc={heroJpg}
          defaultSrcSet={heroWebp}
          maxWidth={2400}
          minWidth={1600}
        />
      </div>

      <h2 className="asection">Couvertures des collections</h2>
      <p className="asection__sub">
        Les {HOME_COLLECTION_COUNT} premières collections apparaissent sur l’accueil. Format paysage conseillé (4:3), 1200 px de large.
      </p>
      {collections.loading && !collections.loaded && <p className="state">Chargement des collections…</p>}
      <div className="slots">
        {homeCollections.map((c, i) => (
          <ImageSlot
            key={c.id}
            slot={{ type: 'collection', id: c.id }}
            measureSelector={`.collections__item--${i + 1} .collection-card`}
            title={c.name}
            variant="card"
            label={c.name}
            isCustom={Boolean(c.coverImagePath)}
            currentSrc={mediaUrl(c.coverImagePath)}
            currentAlt={c.coverAlt}
            currentFraming={c.coverFraming}
            placeholder={placeholderFor(c.slug)}
            maxWidth={1200}
            minWidth={700}
          />
        ))}
      </div>

      <h2 className="asection">Bannière « Collection à la une »</h2>
      <p className="asection__sub">
        Collection en vitrine : <strong>{showcaseName ?? 'aucune (contenu par défaut)'}</strong>. Elle se choisit avec le bouton « Vitrine » dans Collections.
      </p>
      <div className="slots slots--one">
        <ImageSlot
          slot={{ type: 'home', key: 'featured' }}
          title={`Image de la bannière ${showcaseName ?? 'Alluvions'}`}
          hint="Format paysage, 1800 px de large. L’image occupe la partie gauche de la bannière."
          variant="featured"
          isCustom={Boolean(featured?.imagePath)}
          currentSrc={mediaUrl(featured?.imagePath)}
          currentAlt={featured?.altText}
          currentFraming={featured?.framing}
          placeholder="horizons"
          maxWidth={1800}
          minWidth={1100}
        />
      </div>

      <h2 className="asection">Page de connexion</h2>
      <p className="asection__sub">
        Image de fond de l’écran de connexion. Sur ordinateur elle occupe tout l’écran (le formulaire est à droite :
        gardez le sujet à gauche) ; sur téléphone elle forme le bandeau du haut.{' '}
        <a href={`${authority}/Account/Login`} target="_blank" rel="noreferrer">Voir la page de connexion ↗</a>
      </p>
      <div className="slots slots--one">
        <ImageSlot
          slot={{ type: 'home', key: 'login' }}
          title="Fond de la page de connexion"
          hint="Format paysage, idéalement 2400 px de large."
          variant="login"
          isCustom={Boolean(login?.imagePath)}
          currentSrc={mediaUrl(login?.imagePath)}
          currentAlt={login?.altText}
          currentFraming={login?.framing}
          defaultSrc={loginFond}
          maxWidth={2400}
          minWidth={1600}
        />
      </div>
    </section>
  );
};

export default HomeMediaPage;
