import React from "react";
import { Composition } from "remotion";
import { BanqiaoShort, BANQIAO_FRAMES } from "./videos/banqiao/Bridge";

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="BanqiaoShort" component={BanqiaoShort} durationInFrames={BANQIAO_FRAMES} fps={30} width={1080} height={1920} />
  </>
);
