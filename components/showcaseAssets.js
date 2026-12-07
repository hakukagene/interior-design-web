import home from '../public/images/showcase/home.webp';
import homeThumb from '../public/images/showcase/home-thumb.webp';
import design from '../public/images/showcase/design.webp';
import designThumb from '../public/images/showcase/design-thumb.webp';
import construction from '../public/images/showcase/construction.webp';
import constructionThumb from '../public/images/showcase/construction-thumb.webp';
import furniture from '../public/images/showcase/furniture.webp';
import furnitureThumb from '../public/images/showcase/furniture-thumb.webp';
import materials from '../public/images/showcase/materials.webp';
import materialsThumb from '../public/images/showcase/materials-thumb.webp';
import equipment from '../public/images/showcase/equipment.webp';
import equipmentThumb from '../public/images/showcase/equipment-thumb.webp';
import additional from '../public/images/showcase/additional.webp';
import additionalThumb from '../public/images/showcase/additional-thumb.webp';
import legacyHero from '../public/images/interior-hero.webp';

export const showcaseAssets = {
 home: {full: home, thumb: homeThumb},
 design: {full: design, thumb: designThumb},
 construction: {full: construction, thumb: constructionThumb},
 furniture: {full: furniture, thumb: furnitureThumb},
 materials: {full: materials, thumb: materialsThumb},
 equipment: {full: equipment, thumb: equipmentThumb},
 additional: {full: additional, thumb: additionalThumb}
};
export const heroBackground = 'url("'+showcaseAssets.home.full.src+'"), url("'+legacyHero.src+'")';
