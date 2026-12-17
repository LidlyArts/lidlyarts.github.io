import { Aquarium } from '../components/funcorner/Aquarium';
import { DoodlePad } from '../components/funcorner/DoodlePad';
import { FanArtFridge } from '../components/funcorner/FanArtFridge';
import { Scrapbook } from '../components/funcorner/Scrapbook';

export function FunCornerPage({ isActive }: { isActive: boolean }) {
  return (
    <div className={`page${isActive ? ' active' : ''}`} id="page-funcorner">
      <h1 className="hero-title" style={{ fontSize: 52 }}>
        Fun corner
      </h1>
      <p className="tagline">Doodle something or feed the fish</p>
      <DoodlePad />
      <Aquarium isActive={isActive} />
      <Scrapbook />
      <FanArtFridge />
    </div>
  );
}
