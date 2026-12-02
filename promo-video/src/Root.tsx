import { Composition } from "remotion";
import { Promo } from "./Promo";
import { END_SECONDS } from "./timeline";
import { FPS, HEIGHT, WIDTH } from "./theme";
import { PromoV2 } from "./v2/PromoV2";
import { END_SECONDS as V2_END } from "./v2/timing";

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="AgentLanePromo" component={Promo} durationInFrames={Math.round(END_SECONDS * FPS)} fps={FPS} width={WIDTH} height={HEIGHT} />
    <Composition id="AgentLanePromoV2" component={PromoV2} durationInFrames={Math.round(V2_END * FPS)} fps={FPS} width={WIDTH} height={HEIGHT} />
  </>
);
