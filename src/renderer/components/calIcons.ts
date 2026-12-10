import fomc from '../assets/img/cal-fomc.png';
import usdata from '../assets/img/cal-usdata.png';
import cnmeeting from '../assets/img/cal-cnmeeting.png';
import cndata from '../assets/img/cal-cndata.png';
import earnings from '../assets/img/cal-earnings.png';
import holiday from '../assets/img/cal-holiday.png';
import expiry from '../assets/img/cal-expiry.png';
import note from '../assets/img/cal-note.png';
import season from '../assets/img/cal-season.png';
import festival from '../assets/img/cal-festival.png';
import calendar from '../assets/img/icon-calendar.png';
import board from '../assets/img/icon-board.png';
import bin from '../assets/img/icon-bin.png';
import heart from '../assets/img/icon-heart.png';
import cropGold from '../assets/img/crop-gold.png';
import cropGood from '../assets/img/crop-good.png';
import cropFlat from '../assets/img/crop-flat.png';
import cropWilted from '../assets/img/crop-wilted.png';
import cropCrow from '../assets/img/crop-crow.png';
import type { CalKind } from '../lib/calendar';
import type { CropGrade } from '../lib/shipping';

export const CAL_ICONS = { fomc, usdata, cnmeeting, cndata, earnings, holiday, expiry, note, season, festival, calendar, board, bin, heart };

export function calIcon(k: CalKind) {
  return CAL_ICONS[k];
}

export const CROP_ICONS: Record<CropGrade, string> = { gold: cropGold, good: cropGood, flat: cropFlat, wilted: cropWilted, crow: cropCrow };
