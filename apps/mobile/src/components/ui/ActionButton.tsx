
import {Pressable,Text, StyleSheet} from'react-native'
type ActionButtonProps = {
    label: string;
    onPress: ()=> void;
 }

 export default function ActionButton({label,onPress}:ActionButtonProps){
    return(
        
            <Pressable  accessibilityRole="button" onPress={onPress} style={styles.button}>
               <Text style={styles.text}>{label}</Text>
            </Pressable>

        
    )
 }
 const styles = StyleSheet.create({
    
    button: {
    backgroundColor: '#1E3A5F',
    paddingVertical: 14,
    paddingHorizontal: 28,
    borderRadius: 12,
    marginTop: 28,
    width: '100%',
    alignItems: 'center',
   
  },
  text: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '600',
  },

    

 })