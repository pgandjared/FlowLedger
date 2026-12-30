import type { LucideIcon } from 'lucide-react'
import {
  Utensils, CarFront, ShoppingBag, House, Coffee, Popcorn, Apple, HeartPulse, Smartphone,
  BookOpen, Gift, Plane, Shirt, PawPrint, Gamepad2, Music2, TrainFront, CarTaxiFront,
  Bike, Fuel, Dumbbell, Flower2, Sparkles, Baby, Wallet, BriefcaseBusiness, Award,
  TrendingUp, Undo2, Coins, Landmark, CreditCard, MessageCircle, WalletCards, Banknote,
  ArrowLeftRight, Camera, Laptop, Watch, Headphones, Tent, Gem, Flag, PiggyBank,
  Palmtree, Rocket, Heart, Star, ShieldCheck, Sun, Mountain, Sofa, Cake, Film, Package, Ellipsis,
} from 'lucide-react'
import { type IconKey, type ColorKey, colors, icons } from '../domain/model'

export const glyphs: Record<IconKey,LucideIcon> = {
  meal:Utensils, car:CarFront, bag:ShoppingBag, home:House, coffee:Coffee, popcorn:Popcorn, fruit:Apple,
  health:HeartPulse, phone:Smartphone, book:BookOpen, gift:Gift, plane:Plane, tshirt:Shirt,
  paw:PawPrint, game:Gamepad2, music:Music2, train:TrainFront, taxi:CarTaxiFront, bike:Bike, fuel:Fuel,
  fitness:Dumbbell, flower:Flower2, beauty:Sparkles, kids:Baby, wallet:Wallet, salary:BriefcaseBusiness,
  bonus:Award, invest:TrendingUp, refund:Undo2, coins:Coins, bank:Landmark, card:CreditCard,
  chat:MessageCircle, alipay:WalletCards, cash:Banknote, transfer:ArrowLeftRight, camera:Camera, laptop:Laptop,
  watch:Watch, headphones:Headphones, tent:Tent, ring:Gem, flag:Flag, pig:PiggyBank, island:Palmtree,
  rocket:Rocket, heart:Heart, star:Star, shield:ShieldCheck, sun:Sun, mountain:Mountain, sofa:Sofa, cake:Cake,
  film:Film, parcel:Package, more:Ellipsis,
}
const names = '餐饮 汽车 购物 住房 咖啡 电影 水果 医疗 手机 书籍 礼物 飞机 衣服 宠物 游戏 音乐 火车 打车 单车 燃油 运动 鲜花 美容 儿童 钱包 工资 奖金 理财 退款 硬币 银行 卡片 聊天 支付 现金 转账 相机 电脑 手表 耳机 露营 宝石 旗帜 存钱 海岛 火箭 爱心 星星 保障 太阳 山峰 沙发 蛋糕 影片 包裹 更多'.split(' ')
const colorNames = ['蓝紫','薄荷','蓝色','玫红','金色','橙色','天蓝','淡紫','青绿']
export function Badge({icon,color,large=false,size}: {icon:IconKey;color:ColorKey;large?:boolean;size?:number}) {
  const Icon = glyphs[icon]
  return <span className={'badge tint-'+color+(large?' large':'')} aria-hidden="true"><Icon size={size??(large?25:20)}/></span>
}
export function IconPicker({icon,color,onIcon,onColor}:{
  icon:IconKey;color:ColorKey;onIcon:(x:IconKey)=>void;onColor:(x:ColorKey)=>void
}) {
  return <div className={'icon-picker tint-'+color}>
    <div className="swatches" role="group" aria-label="颜色">
      {colors.map((c,i)=><button key={c} type="button" className={'swatch tint-'+c} aria-label={colorNames[i]} aria-pressed={c===color} onClick={()=>onColor(c)}><i/></button>)}
    </div>
    <div className="icon-grid" role="group" aria-label="图标">
      {icons.map((k,i)=>{
        const Icon=glyphs[k]
        return <button type="button" key={k} aria-label={names[i]+'图标'} aria-pressed={k===icon} onClick={()=>onIcon(k)}><Icon size={21}/></button>
      })}
    </div>
  </div>
}

